import { afterAll, beforeAll } from "vitest";
import { closeMongo, mongoDb } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { syncMongo } from "../../scripts/sync-mongo";

/**
 * Before each integration test FILE: empty both test databases and recreate MongoDB
 * collections with their validators and indexes. Tests inside a file share that state
 * and build on it deliberately.
 */

const GUARD = /jhoko_test|jhoko_cakes_test/;

export async function resetDatabases(): Promise<void> {
  if (!GUARD.test(process.env.DATABASE_URL ?? "") || !GUARD.test(process.env.MONGODB_DB ?? "")) {
    throw new Error("Refusing to reset: the test environment is not pointing at the test databases.");
  }
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((table) => `"${table.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);

  const db = await mongoDb();
  await db.dropDatabase();
  await syncMongo(db, () => undefined);
}

beforeAll(async () => {
  await resetDatabases();
});

afterAll(async () => {
  await closeMongo();
  await prisma.$disconnect();
});
