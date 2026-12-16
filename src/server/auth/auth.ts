import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin as adminPlugin, twoFactor } from "better-auth/plugins";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { ac, authRoles } from "@/server/auth/permissions";
import { sendTemplate } from "@/server/email/send";

/**
 * Better Auth configuration. Accounts and sessions live in PostgreSQL (ARCHITECTURE §12.1)
 * so that orders, payments and audit entries can reference a real account row.
 */

const baseURL = env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_SITE_URL;

/** Limits apply in production. They can be switched on elsewhere to test them. */
const rateLimitEnabled = env.isProduction || process.env.ENABLE_AUTH_RATE_LIMIT === "true";

export const auth = betterAuth({
  appName: "Jhoko Cakes",
  baseURL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  trustedOrigins: [baseURL],

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
    // Customers may shop before verifying; verification gates attaching guest orders (§12.3).
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendTemplate("password-reset", user.email, { name: user.name, url }, { relatedType: "user", relatedId: user.id });
    },
    // Reset and staff invitation links are emailed, so using one proves control of the address:
    // it counts as confirming it (otherwise a removed staff member could not be invited again).
    onPasswordReset: async ({ user }) => {
      if (user.emailVerified) return;
      try {
        await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
        logger.info("account.email_verified_by_reset", { userId: user.id });
      } catch (error) {
        // The new password is already saved; the address can still be confirmed the usual way.
        logger.error("account.email_verify_on_reset_failed", { userId: user.id, error });
      }
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendTemplate("verify-email", user.email, { name: user.name, url }, { relatedType: "user", relatedId: user.id });
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    // Short signed cookie cache so most requests do not query the session table.
    // Staff checks bypass it (see session.ts) so role changes and bans apply at once.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  rateLimit: {
    enabled: rateLimitEnabled,
    storage: "database",
    window: 60,
    max: 120,
    customRules: {
      "/sign-in/email": { window: 60, max: 6 },
      "/sign-up/email": { window: 60 * 10, max: 6 },
      "/request-password-reset": { window: 60 * 10, max: 4 },
      "/reset-password": { window: 60 * 10, max: 6 },
      "/send-verification-email": { window: 60 * 10, max: 4 },
      "/two-factor/verify-totp": { window: 60, max: 6 },
      "/two-factor/verify-backup-code": { window: 60, max: 6 },
    },
  },

  advanced: {
    cookiePrefix: "jhoko",
    useSecureCookies: baseURL.startsWith("https://"),
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          logger.info("account.created", { userId: user.id });
        },
      },
    },
  },

  plugins: [
    adminPlugin({
      ac,
      roles: authRoles,
      defaultRole: "customer",
      adminRoles: ["admin"],
    }),
    twoFactor({ issuer: "Jhoko Cakes" }),
    // Must stay last: lets Server Actions set auth cookies.
    nextCookies(),
  ],
});

export type Auth = typeof auth;
