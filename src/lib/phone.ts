import { parsePhoneNumberFromString } from "libphonenumber-js/min";

/**
 * Normalises a phone number typed in any common Nigerian form — "0803 123 4567",
 * "803 123 4567", "+234 803 123 4567" — to E.164 ("+2348031234567").
 * Numbers from other countries are accepted when written with their country code.
 * Returns null when the number is not valid.
 */
export function normalisePhone(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const parsed = parsePhoneNumberFromString(text, "NG");
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/** "+2348031234567" → "0803 123 4567" for Nigerian numbers; international format otherwise. */
export function formatPhone(e164: string): string {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  return parsed.country === "NG" ? parsed.formatNational() : parsed.formatInternational();
}

/** Digits only, for wa.me links. */
export function whatsappNumber(e164: string): string {
  return e164.replace(/\D/g, "");
}
