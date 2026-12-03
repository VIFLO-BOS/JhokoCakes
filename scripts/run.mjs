// Runs a TypeScript script from this folder with the app's import aliases:
//
//   node scripts/run.mjs seed
//   node scripts/run.mjs create-admin owner@example.com "Owner Name"
//
// The script is bundled with esbuild (packages stay external) and then executed, so scripts
// can import application modules exactly as the app does ("@/modules/…", "@/server/…").

import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [name, ...rest] = process.argv.slice(2);

if (!name || !/^[a-z0-9-]+$/.test(name)) {
  console.error("Usage: node scripts/run.mjs <script-name> [arguments]");
  process.exit(1);
}
const entry = path.join(root, "scripts", `${name}.ts`);
if (!existsSync(entry)) {
  console.error(`No such script: scripts/${name}.ts`);
  process.exit(1);
}

// Load .env unless the variables are already provided (tests set their own).
const envFile = path.join(root, ".env");
if (existsSync(envFile) && !process.env.JHOKO_SKIP_DOTENV) process.loadEnvFile(envFile);

const outdir = path.join(root, ".tmp", "scripts");
await mkdir(outdir, { recursive: true });
const outfile = path.join(outdir, `${name}.mjs`);

await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  sourcemap: "inline",
  logLevel: "warning",
  alias: {
    "@": path.join(root, "src"),
    // The app marks server code with this import; outside Next.js it is a no-op.
    "server-only": path.join(root, "tools", "server-only", "empty.js"),
    // Next.js request-scoped modules do not exist outside a request; see tools/script-stubs.
    "next/cache": path.join(root, "tools", "script-stubs", "next-cache.js"),
    "next/headers": path.join(root, "tools", "script-stubs", "next-headers.js"),
    "next/navigation": path.join(root, "tools", "script-stubs", "next-navigation.js"),
    "next/server": path.join(root, "tools", "script-stubs", "next-server.js"),
  },
  tsconfig: path.join(root, "tsconfig.json"),
});

process.chdir(root);
process.argv = [process.argv[0], outfile, ...rest];
try {
  const module = await import(pathToFileURL(outfile).href);
  if (typeof module.default === "function") await module.default(rest);
  // Database clients keep the process alive; scripts are done when their main function returns.
  process.exit(process.exitCode ?? 0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
