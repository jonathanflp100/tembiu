/**
 * Formats integer Guaraníes without decimals using dot thousands separator.
 * Example: 45000 -> "Gs. 45.000"
 */
export function formatGs(amount: number): string {
  const safeInt = Math.round(Number.isFinite(amount) ? amount : 0);
  const negative = safeInt < 0;
  const absStr = Math.abs(safeInt)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}Gs. ${absStr}`;
}

/**
 * Parses a user-entered Guaraníes string (e.g. "50.000" or "Gs. 50000") into an integer.
 */
export function parseGsInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10);
}

/**
 * Formats raw numeric digits for Guaraníes input display (e.g. "100.000").
 */
export function formatGsDigits(amount: number): string {
  const safeInt = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  if (safeInt === 0) return '';
  return safeInt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
