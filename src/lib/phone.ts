/**
 * Paraguay mobile phone utilities (+595, display mask "09XX XXX XXX").
 */

export function cleanPhonePY(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('595') && digits.length >= 12) {
    digits = '0' + digits.slice(3);
  }
  return digits.slice(0, 10);
}

export function formatPhonePY(input: string): string {
  const digits = cleanPhonePY(input);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 10)}`;
}

export function isValidPhonePY(input: string): boolean {
  const digits = cleanPhonePY(input);
  return /^09\d{8}$/.test(digits);
}

export function toInternationalPY(input: string): string {
  const digits = cleanPhonePY(input);
  if (digits.startsWith('0')) {
    return `595${digits.slice(1)}`;
  }
  return `595${digits}`;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const intl = toInternationalPY(phone);
  const base = `https://wa.me/${intl}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}
