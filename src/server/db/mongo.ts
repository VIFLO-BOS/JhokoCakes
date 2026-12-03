import "server-only";
import { MongoClient, ObjectId, type Collection, type Db } from "mongodb";
import { env } from "@/server/env";
import type { CollectionMap } from "@/server/db/collections";

/**
 * One MongoDB client per server instance with a small pool: the Atlas free tier
 * caps connections, and each serverless instance keeps its own.
 */
const globalForMongo = globalThis as unknown as { __jhokoMongo?: Promise<MongoClient> };

function connect(): Promise<MongoClient> {
  const client = new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 6_000,
    retryWrites: true,
    appName: "jhoko-cakes",
  });
  return client.connect();
}

export function mongoClient(): Promise<MongoClient> {
  globalForMongo.__jhokoMongo ??= connect().catch((error) => {
    globalForMongo.__jhokoMongo = undefined;
    throw error;
  });
  return globalForMongo.__jhokoMongo;
}

export async function mongoDb(): Promise<Db> {
  return (await mongoClient()).db(env.MONGODB_DB);
}

/** Typed handle to a collection: `await col("products")`. */
export async function col<K extends keyof CollectionMap>(name: K): Promise<Collection<CollectionMap[K]>> {
  return (await mongoDb()).collection<CollectionMap[K]>(name);
}

/** Parses a string into an ObjectId, or returns null when it is not a valid id. */
export function toObjectId(id: string | null | undefined): ObjectId | null {
  if (!id || typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) return null;
  return new ObjectId(id);
}

export function newId(): ObjectId {
  return new ObjectId();
}

/** Escapes text for safe use inside a MongoDB regular expression. */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export { ObjectId };

export async function closeMongo(): Promise<void> {
  const pending = globalForMongo.__jhokoMongo;
  globalForMongo.__jhokoMongo = undefined;
  if (pending) await (await pending).close();
}
