import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Test environment. Loads .env for the machine-specific values (database engine paths, the
 * auth secret), then points everything at the TEST databases and the test simulator port.
 * Never touches the development data.
 */
const envFile = path.resolve(__dirname, "../../.env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

Object.assign(process.env, {
  NODE_ENV: "test",
  APP_ENV: "local",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3999",
  BETTER_AUTH_URL: "http://localhost:3999",
  DATABASE_URL: "postgresql://jhoko:jhoko@localhost:5433/jhoko_test?schema=public",
  DIRECT_DATABASE_URL: "postgresql://jhoko:jhoko@localhost:5433/jhoko_test?schema=public",
  MONGODB_URI: process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27017",
  MONGODB_DB: "jhoko_cakes_test",
  PAYSTACK_SECRET_KEY: "sk_test_integration_suite",
  PAYSTACK_BASE_URL: "http://localhost:4011",
  RESEND_API_KEY: "",
  CLOUDINARY_CLOUD_NAME: "",
  CLOUDINARY_API_KEY: "",
  CLOUDINARY_API_SECRET: "",
  CRON_SECRET: "test-cron-secret-0123456789",
  REQUIRE_STAFF_2FA: "false",
  DISABLE_RATE_LIMITS: "true",
});

if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
  process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret-0000";
}
