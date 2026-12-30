/**
 * Normalise a phone number to "+<country code><number>".
 * Bare 10-digit numbers (and 0-prefixed 11-digit ones) are treated as Indian (+91).
 * Returns null when the input can't be a phone number.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  let out: string;
  if (trimmed.startsWith('+')) out = digits;
  else if (digits.length === 10) out = '91' + digits;
  else if (digits.length === 11 && digits.startsWith('0')) out = '91' + digits.slice(1);
  else if (digits.length === 12 && digits.startsWith('91')) out = digits;
  else return null;
  return out.length >= 10 && out.length <= 15 ? '+' + out : null;
}

/** "+919876543210" → "+91 ••••• •3210" for messages that shouldn't reveal the whole number. */
export function maskPhone(phone: string) {
  return phone.slice(0, 3) + ' ••••• •' + phone.slice(-4);
}
