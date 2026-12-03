"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, twoFactorClient } from "better-auth/client/plugins";
import { ac, authRoles } from "@/server/auth/permissions";

/**
 * Browser-side auth client. Sign-in, sign-up, sign-out, password reset and two-step
 * verification all go through this; it talks to /api/auth on the same origin.
 */
export const authClient = createAuthClient({
  plugins: [
    adminClient({ ac, roles: authRoles }),
    twoFactorClient({
      onTwoFactorRedirect() {
        const next = new URLSearchParams(window.location.search).get("next");
        window.location.href = next ? `/login/verify?next=${encodeURIComponent(next)}` : "/login/verify";
      },
    }),
  ],
});

export const { signIn, signUp, signOut, useSession } = authClient;
