import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { BSON } from "mongodb";
import { closeMongo, mongoDb } from "@/server/db/mongo";
import { COLLECTION_NAMES } from "@/server/db/collections";

/**
 * Exports every MongoDB collection to a dated folder as Extended JSON, which keeps ObjectIds
 * and dates exact (ARCHITECTURE §22.3: the Atlas free tier has no backups of its own).
 *
 *   pnpm mongo:backup                     → .data/backups/<timestamp>/
 *   pnpm mongo:backup /path/to/folder     → /path/to/folder/<timestamp>/
 *
 * Run it from a scheduled job on a machine or CI runner, and keep the folders somewhere private.
 * Restore with `node scripts/run.mjs restore-mongo <folder>`.
 */
export default async function main(args: string[]) {
  const root = path.resolve(args[0] ?? path.join(".data", "backups"));
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const folder = path.join(root, stamp);
  await mkdir(folder, { recursive: true });

  const db = await mongoDb();
  let total = 0;
  for (const name of COLLECTION_NAMES) {
    const docs = await db.collection(name).find({}).toArray();
    // One document per line, so large collections stay streamable and diffable.
    const body = docs.map((doc) => BSON.EJSON.stringify(doc, { relaxed: false })).join("\n");
    await writeFile(path.join(folder, `${name}.ejson`), body ? `${body}\n` : "", "utf8");
    total += docs.length;
    console.log(`  ${name.padEnd(24)} ${docs.length}`);
  }
  await writeFile(path.join(folder, "manifest.json"), JSON.stringify({ database: db.databaseName, createdAt: new Date().toISOString(), collections: COLLECTION_NAMES, documents: total }, null, 2));
  await closeMongo();
  console.log(`\nBacked up ${total} documents from "${db.databaseName}" to ${folder}`);
}
