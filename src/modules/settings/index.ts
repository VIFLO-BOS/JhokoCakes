import "server-only";
import { cached, invalidate, tags } from "@/server/cache";
import { col } from "@/server/db/mongo";
import { DEFAULT_SETTINGS, SETTINGS_KEYS, settingsSchemas, type SettingsKey, type SettingsMap } from "@/modules/settings/types";

export * from "@/modules/settings/types";

/**
 * Business settings (ARCHITECTURE §7.2). Reads are cached and fall back to defaults,
 * so the shop works before any settings document exists.
 */

async function readSettings<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  const collection = await col("settings");
  const doc = await collection.findOne({ key });
  if (!doc) return DEFAULT_SETTINGS[key];
  // Stored values are re-parsed so a field added later picks up its default.
  const parsed = settingsSchemas[key].safeParse(doc.value);
  return (parsed.success ? parsed.data : DEFAULT_SETTINGS[key]) as SettingsMap[K];
}

const readSettingsCached = cached(readSettings, ["settings"], { tags: [tags.settings] }) as typeof readSettings;

export function getSettings<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  return readSettingsCached(key);
}

/** Reads straight from the database. Use inside transactions and jobs where staleness would matter. */
export function getSettingsFresh<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  return readSettings(key);
}

export async function getAllSettings(): Promise<SettingsMap> {
  const entries = await Promise.all(SETTINGS_KEYS.map(async (key) => [key, await readSettings(key)] as const));
  return Object.fromEntries(entries) as SettingsMap;
}

/** Validates and saves one settings document. Returns the stored value. */
export async function updateSettings<K extends SettingsKey>(key: K, value: unknown, userId: string | null): Promise<SettingsMap[K]> {
  const parsed = settingsSchemas[key].parse(value) as SettingsMap[K];
  const collection = await col("settings");
  await collection.updateOne({ key }, { $set: { key, value: parsed, updatedAt: new Date(), updatedBy: userId } }, { upsert: true });
  invalidate(tags.settings);
  return parsed;
}

/** One-line postal address for footers, emails and structured data. */
export function formatBusinessAddress(business: SettingsMap["business"]): string {
  return [business.addressLine, business.city, business.state].filter(Boolean).join(", ");
}
