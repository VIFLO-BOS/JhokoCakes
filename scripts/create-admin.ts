import { provisionAccount } from "@/server/auth/provision";
import { prisma } from "@/server/db/prisma";
import { isRole } from "@/server/auth/permissions";

/**
 * Creates a staff account from the command line. This is how the first admin is made:
 * there is no public route to a staff role.
 *
 *   pnpm admin:create owner@example.com "Owner Name"            (admin; prompts nothing, prints a one-time password)
 *   pnpm admin:create owner@example.com "Owner Name" manager
 *
 * Set ADMIN_PASSWORD to choose the password; otherwise a random one is generated and printed once.
 */
export default async function main(args: string[]) {
  const [email, name, roleArg = "admin"] = args;
  if (!email || !name) {
    console.error('Usage: pnpm admin:create <email> "<name>" [admin|manager|staff]');
    process.exitCode = 1;
    return;
  }
  if (!isRole(roleArg) || roleArg === "customer") {
    console.error("Role must be one of: admin, manager, staff");
    process.exitCode = 1;
    return;
  }

  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? (await import("node:crypto")).randomBytes(15).toString("base64url");
  try {
    const account = await provisionAccount({ email, name, password, role: roleArg, emailVerified: true });
    console.log(`Created ${roleArg} account for ${account.email}.`);
    if (generated) console.log(`One-time password (change it after signing in): ${password}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
