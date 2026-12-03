import "server-only";
import { z } from "zod";

/**
 * Validated environment. Import `env` anywhere on the server; never read process.env directly.
 * Empty strings are treated as "not set" so a blank line in .env behaves like a missing one.
 */

const PAYSTACK_LIVE_URL = "https://api.paystack.co";

const blankToUndefined = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);
const optionalString = z.preprocess(blankToUndefined, z.string().optional());

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /** Where this deployment runs. Strict production rules apply only when this is "production". */
    APP_ENV: z.enum(["local", "preview", "production"]).default("local"),

    NEXT_PUBLIC_SITE_URL: z.url(),

    DATABASE_URL: z.string().min(1),
    MONGODB_URI: z.string().min(1),
    MONGODB_DB: z.string().min(1),

    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
    BETTER_AUTH_URL: z.preprocess(blankToUndefined, z.url().optional()),

    PAYSTACK_SECRET_KEY: optionalString,
    PAYSTACK_BASE_URL: z.preprocess(blankToUndefined, z.url().default(PAYSTACK_LIVE_URL)),

    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,

    RESEND_API_KEY: optionalString,
    EMAIL_FROM: z.preprocess(blankToUndefined, z.string().default("Jhoko Cakes <hello@jhokocakes.test>")),
    /** Where staff alerts go when no recipients are configured in settings. */
    STAFF_ALERT_EMAIL: optionalString,

    CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),

    /** Staff must enrol an authenticator app before using the dashboard. Defaults to on in production. */
    REQUIRE_STAFF_2FA: z.preprocess(blankToUndefined, z.enum(["true", "false"]).optional()),
  })
  .superRefine((value, ctx) => {
    if (value.APP_ENV !== "production") return;
    const require = (key: keyof typeof value, why: string) => {
      if (!value[key]) ctx.addIssue({ code: "custom", path: [key], message: `${String(key)} is required in production: ${why}` });
    };
    require("PAYSTACK_SECRET_KEY", "payments cannot be taken without it");
    require("CLOUDINARY_CLOUD_NAME", "images cannot be stored on the server's disk");
    require("CLOUDINARY_API_KEY", "images cannot be stored on the server's disk");
    require("CLOUDINARY_API_SECRET", "images cannot be stored on the server's disk");
    require("RESEND_API_KEY", "customers must receive order emails");
    if (value.PAYSTACK_BASE_URL.replace(/\/$/, "") !== PAYSTACK_LIVE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["PAYSTACK_BASE_URL"],
        message: "Production must talk to the real Paystack API. Remove PAYSTACK_BASE_URL.",
      });
    }
    if (value.PAYSTACK_SECRET_KEY && !value.PAYSTACK_SECRET_KEY.startsWith("sk_live_")) {
      ctx.addIssue({ code: "custom", path: ["PAYSTACK_SECRET_KEY"], message: "Production requires a live Paystack secret key." });
    }
  });

export type Env = z.infer<typeof schema> & {
  isProduction: boolean;
  paystackConfigured: boolean;
  paystackIsSimulator: boolean;
  cloudinaryConfigured: boolean;
  emailConfigured: boolean;
  requireStaff2fa: boolean;
};

function resolveAppEnv(): string | undefined {
  if (process.env.APP_ENV) return process.env.APP_ENV;
  if (process.env.VERCEL_ENV === "production") return "production";
  if (process.env.VERCEL_ENV === "preview") return "preview";
  return undefined;
}

function load(): Env {
  const parsed = schema.safeParse({ ...process.env, APP_ENV: resolveAppEnv() });
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  const value = parsed.data;
  const baseUrl = value.PAYSTACK_BASE_URL.replace(/\/$/, "");
  return {
    ...value,
    PAYSTACK_BASE_URL: baseUrl,
    isProduction: value.APP_ENV === "production",
    paystackConfigured: Boolean(value.PAYSTACK_SECRET_KEY),
    paystackIsSimulator: baseUrl !== PAYSTACK_LIVE_URL,
    cloudinaryConfigured: Boolean(value.CLOUDINARY_CLOUD_NAME && value.CLOUDINARY_API_KEY && value.CLOUDINARY_API_SECRET),
    emailConfigured: Boolean(value.RESEND_API_KEY),
    requireStaff2fa: value.REQUIRE_STAFF_2FA ? value.REQUIRE_STAFF_2FA === "true" : value.APP_ENV === "production",
  };
}

let cached: Env | undefined;

/** Parsed lazily so that importing this file never throws; the first property read validates. */
export const env: Env = new Proxy({} as Env, {
  get(_target, property: string) {
    cached ??= load();
    return cached[property as keyof Env];
  },
});

/** Called once at server start (instrumentation.ts) so a bad configuration fails immediately. */
export function assertEnv(): void {
  cached ??= load();
}
