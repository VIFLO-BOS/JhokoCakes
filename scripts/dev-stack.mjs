// Starts everything needed to click through a purchase locally:
// the Paystack development simulator and the Next.js dev server.
//
//   pnpm dev:stack
//
// PostgreSQL must already be running (pnpm db:up) and MongoDB reachable.

import { spawn } from "node:child_process";

const children = [];

function start(label, command, args) {
  const child = spawn(command, args, { stdio: "inherit", shell: true });
  child.on("exit", (code) => {
    console.log(`[dev-stack] ${label} exited (${code ?? "signal"})`);
    shutdown(code ?? 0);
  });
  children.push(child);
}

let closing = false;
function shutdown(code) {
  if (closing) return;
  closing = true;
  for (const child of children) if (!child.killed) child.kill();
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

start("paystack simulator", "node", ["scripts/run.mjs", "paystack-simulator"]);
start("next dev", "pnpm", ["dev"]);
