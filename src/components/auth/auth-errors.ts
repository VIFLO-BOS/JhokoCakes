/**
 * Turns Better Auth client errors into sentences for people. Sign-in failures never say whether
 * the email address is registered (ARCHITECTURE §12.2, §19.1 #10).
 */

export type AuthClientError = { code?: string; message?: string; status?: number; statusText?: string } | null | undefined;

export const NETWORK_ERROR = "We could not reach the server. Check your connection and try again.";
export const RATE_LIMITED = "Too many attempts. Please wait a minute and try again.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email address and password do not match. Check them and try again.",
  INVALID_PASSWORD: "That password is not right. Enter the password you sign in with.",
  CREDENTIAL_ACCOUNT_NOT_FOUND: "That password is not right. Enter the password you sign in with.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  PASSWORD_TOO_LONG: "Use at most 128 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  // Registration cannot hide an existing account without requiring verification before sign-in;
  // the wording at least does not confirm whose it is.
  USER_ALREADY_EXISTS: "We could not create an account with that email address. If you already have one, sign in or reset your password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "We could not create an account with that email address. If you already have one, sign in or reset your password.",
  BANNED_USER: "This account cannot sign in. Please contact us if you think this is a mistake.",
  INVALID_TOKEN: "This link has expired or has already been used. Ask for a new one below.",
  TOKEN_EXPIRED: "This link has expired. Ask for a new one below.",
  EMAIL_ALREADY_VERIFIED: "Your email address is already confirmed.",
  EMAIL_MISMATCH: "That is not the email address on this account.",
  INVALID_CODE: "That code did not work. Codes change every 30 seconds: enter the one your app shows now.",
  INVALID_BACKUP_CODE: "That backup code did not work. Each backup code works only once.",
  INVALID_TWO_FACTOR_COOKIE: "Your sign-in timed out. Please sign in again.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Too many wrong codes. Please sign in again to get a fresh attempt.",
  ACCOUNT_TEMPORARILY_LOCKED: "Too many wrong codes. Two-step sign-in is locked for a short while; please try again later.",
  TOTP_ALREADY_ENABLED: "Two-step verification is already on for this account. Reload the page.",
  TWO_FACTOR_NOT_ENABLED: "Two-step verification is not on for this account. Reload the page.",
  TOTP_NOT_ENABLED: "Two-step verification is not set up for this account. Please sign in again.",
  SESSION_EXPIRED: "Your session has ended. Please sign in again.",
  UNAUTHORIZED: "Your session has ended. Please sign in again.",
};

export function authErrorMessage(error: AuthClientError, fallback = "Something went wrong on our side. Please try again."): string {
  if (!error) return fallback;
  if (error.status === 429) return RATE_LIMITED;
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]!;
  if (!error.status) return NETWORK_ERROR;
  return fallback;
}

export function isTwoFactorTimeout(error: AuthClientError): boolean {
  return error?.code === "INVALID_TWO_FACTOR_COOKIE" || error?.code === "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE";
}
