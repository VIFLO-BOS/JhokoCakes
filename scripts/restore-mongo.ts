import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { BSON, type Document } from "mongodb";
import { closeMongo, mongoDb } from "@/server/db/mongo";
import { COLLECTION_NAMES } from "@/server/db/collections";
import { syncMongo } from "./sync-mongo";

/**
 * Restores a folder written by backup-mongo, replacing the current contents of every collection
 * in it. Orders and payments live in PostgreSQL and are not affected.
 *
 *   node scripts/run.mjs restore-mongo .data/backups/<timestamp> --yes
 *
 * Without --yes it only reports what it would do.
 */
export default async function main(args: string[]) {
  const folder = args.find((arg) => !arg.startsWith("--"));
  const confirmed = args.includes("--yes");
  if (!folder || !existsSync(path.join(folder, "manifest.json"))) {
    console.error("Usage: node scripts/run.mjs restore-mongo <backup folder> [--yes]");
    process.exitCode = 1;
    return;
  }

  const db = await mongoDb();
  console.log(`${confirmed ? "Restoring" : "Dry run: would restore"} ${folder} into "${db.databaseName}"\n`);
  for (const name of COLLECTION_NAMES) {
    const file = path.join(folder, `${name}.ejson`);
    if (!existsSync(file)) continue;
    const lines = (await readFile(file, "utf8")).split("\n").filter(Boolean);
    const docs = lines.map((line) => BSON.EJSON.parse(line, { relaxed: false }) as Document);
    console.log(`  ${name.padEnd(24)} ${docs.length}`);
    if (!confirmed) continue;
    await db.collection(name).deleteMany({});
    if (docs.length) await db.collection(name).insertMany(docs, { ordered: false });
  }

  if (confirmed) {
    await syncMongo(db, () => undefined);
    console.log("\nRestored. Indexes and validators re-applied.");
  } else {
    console.log("\nNothing changed. Add --yes to restore.");
  }
  await closeMongo();
}
