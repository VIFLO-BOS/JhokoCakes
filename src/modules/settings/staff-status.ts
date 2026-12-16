import "server-only";
import { col } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { getAllSettings } from "@/modules/settings";
import { paymentsConfigured } from "@/modules/payments";
import { SETTINGS_KEYS, type SettingsKey, type SettingsMap } from "@/modules/settings/types";

/**
 * Read-only queries for the owner's settings screen (/admin/settings): the stored values with who
 * last changed each one, and the parts of the set-up that come from the server environment rather
 * than from settings. Nothing here returns a secret.
 */

export type SettingsChange = { at: Date; byName: string | null } | null;

export type SettingsForEdit = {
  /** Current values, read straight from the database (defaults where nothing is saved yet). */
  values: SettingsMap;
  /** When each key was last saved, and by whom. Null when it still uses the defaults. */
  changes: Record<SettingsKey, SettingsChange>;
};

export async function getSettingsForEdit(): Promise<SettingsForEdit> {
  const [values, docs] = await Promise.all([
    getAllSettings(),
    (await col("settings")).find({}, { projection: { key: 1, updatedAt: 1, updatedBy: 1 } }).toArray(),
  ]);
  const userIds = [...new Set(docs.map((doc) => doc.updatedBy).filter((id): id is string => Boolean(id)))];
  const users = userIds.length > 0 ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }) : [];
  const names = new Map(users.map((user) => [user.id, user.name]));
  const changes = Object.fromEntries(
    SETTINGS_KEYS.map((key) => {
      const doc = docs.find((entry) => entry.key === key);
      return [key, doc ? { at: doc.updatedAt, byName: doc.updatedBy ? (names.get(doc.updatedBy) ?? null) : null } : null];
    }),
  ) as Record<SettingsKey, SettingsChange>;
  return { values, changes };
}

export type PaymentSetup = {
  /** A Paystack secret key is set, so checkout can take online payments. */
  configured: boolean;
  /** What kind of key is set, judged from its prefix only. */
  keyMode: "live" | "test" | "other" | null;
  /** Payments go to the local development simulator instead of Paystack. */
  simulator: boolean;
  /** The simulator's address, shown only when it is in use. */
  simulatorUrl: string | null;
  /** The address to enter in the Paystack dashboard for webhooks. */
  webhookUrl: string;
  production: boolean;
};

export type EmailSetup = {
  /** "resend": emails are sent. "file": development only, written to .data/mail. */
  transport: "resend" | "file";
  from: string;
  /** STAFF_ALERT_EMAIL: used for staff alerts when no recipients are saved in settings. */
  fallbackRecipient: string | null;
};

export type SetupStatus = { payments: PaymentSetup; email: EmailSetup };

export function getSetupStatus(): SetupStatus {
  const key = env.PAYSTACK_SECRET_KEY ?? "";
  const keyMode: PaymentSetup["keyMode"] = !key ? null : key.startsWith("sk_live_") ? "live" : key.startsWith("sk_test_") ? "test" : "other";
  return {
    payments: {
      configured: paymentsConfigured(),
      keyMode,
      simulator: env.paystackIsSimulator,
      simulatorUrl: env.paystackIsSimulator ? env.PAYSTACK_BASE_URL : null,
      webhookUrl: new URL("/api/webhooks/paystack", env.NEXT_PUBLIC_SITE_URL).toString(),
      production: env.isProduction,
    },
    email: {
      transport: env.emailConfigured ? "resend" : "file",
      from: env.EMAIL_FROM,
      fallbackRecipient: env.STAFF_ALERT_EMAIL ?? null,
    },
  };
}
