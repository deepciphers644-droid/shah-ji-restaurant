/**
 * Shared order-number normalization helpers for display, URL lookup,
 * and Socket.IO room matching.
 * Accepts both new `SHAG-xxxx` numbers and legacy `#SJxxxx` numbers
 * (case-insensitive, optional leading `#`).
 */
export function normalizeOrderNumber(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.trim().toUpperCase().replace(/^#+/, '');
}

export function orderNumbersMatch(a: string | undefined | null, b: string | undefined | null): boolean {
  if (!a || !b) return false;
  const na = normalizeOrderNumber(a);
  const nb = normalizeOrderNumber(b);
  return Boolean(na && nb && na === nb);
}
