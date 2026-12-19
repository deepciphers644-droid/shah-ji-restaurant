export function formatPKR(amount: number): string {
  const safeInt = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safeInt.toLocaleString('en-US')}`;
}
