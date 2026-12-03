import { z } from "zod";

/** Form shapes for the sign-in pages. Better Auth validates again on the server. */

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

const email = z.string().trim().toLowerCase().min(1, "Enter your email address.").max(254, "That email address is too long.").pipe(z.email("Enter a valid email address."));

const newPassword = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters.`);

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX, "That password is too long."),
  rememberMe: z.boolean().default(true),
});
export type SignInValues = z.input<typeof signInSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80, "Keep your name under 80 characters."),
  email,
  password: newPassword,
  phone: z.string().trim().max(20, "That phone number is too long.").default(""),
});
export type RegisterValues = z.input<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.input<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirm: z.string().min(1, "Enter the password again."),
  })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "The two passwords do not match." });
export type ResetPasswordValues = z.input<typeof resetPasswordSchema>;

/** Six digits from the authenticator app; spaces are ignored. */
export const totpCodeSchema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your app.")),
  trustDevice: z.boolean().default(false),
});
export type TotpCodeValues = z.input<typeof totpCodeSchema>;

/** Backup codes look like "aB3dE-x9Kq2" (letters are case-sensitive); spaces are ignored. */
export const backupCodeSchema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(z.string().min(6, "Enter one of your backup codes.").max(40, "That is too long for a backup code.")),
  trustDevice: z.boolean().default(false),
});
export type BackupCodeValues = z.input<typeof backupCodeSchema>;

export const passwordOnlySchema = z.object({
  password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX, "That password is too long."),
});
export type PasswordOnlyValues = z.input<typeof passwordOnlySchema>;
