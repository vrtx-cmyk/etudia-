/**
 * Validates and normalizes a Moroccan WhatsApp phone number to international digits (e.g. "212612345678").
 * Accepts formats such as: 0612345678, 07 12 34 56 78, +212612345678, 00212612345678, 212612345678.
 * Returns null when invalid.
 */
export function normalizeMoroccanWhatsApp(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');

  if (/^0[567]\d{8}$/.test(digits)) {
    return `212${digits.slice(1)}`;
  }

  if (/^212[567]\d{8}$/.test(digits)) {
    return digits;
  }

  if (/^00212[567]\d{8}$/.test(digits)) {
    return digits.slice(2);
  }

  return null;
}

/**
 * Formats an international digits-only number for readable display (e.g. "+212 6 12 34 56 78").
 */
export function formatWhatsAppDisplay(raw: string | null | undefined): string {
  if (!raw) return '—';
  const digits = raw.replace(/\D/g, '');
  if (/^212\d{9}$/.test(digits)) {
    const rest = digits.slice(3);
    return `+212 ${rest[0]} ${rest.slice(1, 3)} ${rest.slice(3, 5)} ${rest.slice(5, 7)} ${rest.slice(7, 9)}`;
  }
  return raw;
}

/**
 * Builds a https://wa.me/<digits>?text=... URL safely.
 */
export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleanDigits = phoneDigits.replace(/\D/g, '');
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}
