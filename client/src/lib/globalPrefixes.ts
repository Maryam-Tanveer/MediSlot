export interface PhonePrefixOption {
  code: string;
  country: string;
  iso: string;
}

export const GLOBAL_PHONE_PREFIXES: PhonePrefixOption[] = [
  { code: '+92', country: 'Pakistan', iso: 'PK' },
  { code: '+1', country: 'USA / Canada', iso: 'US' },
  { code: '+44', country: 'United Kingdom', iso: 'GB' },
  { code: '+971', country: 'UAE', iso: 'AE' },
  { code: '+966', country: 'Saudi Arabia', iso: 'SA' },
  { code: '+974', country: 'Qatar', iso: 'QA' },
  { code: '+965', country: 'Kuwait', iso: 'KW' },
  { code: '+968', country: 'Oman', iso: 'OM' },
  { code: '+973', country: 'Bahrain', iso: 'BH' },
  { code: '+91', country: 'India', iso: 'IN' },
  { code: '+880', country: 'Bangladesh', iso: 'BD' },
  { code: '+61', country: 'Australia', iso: 'AU' },
  { code: '+49', country: 'Germany', iso: 'DE' },
  { code: '+33', country: 'France', iso: 'FR' },
  { code: '+90', country: 'Turkey', iso: 'TR' },
  { code: '+60', country: 'Malaysia', iso: 'MY' },
  { code: '+65', country: 'Singapore', iso: 'SG' },
];

export const DEFAULT_PHONE_PREFIX = '+92';

/**
 * Splits a full international phone string (e.g. "+92 3001234567") into prefix and local digits.
 */
export function splitPhoneWithPrefix(fullPhone?: string | null): {
  prefix: string;
  number: string;
} {
  if (!fullPhone) {
    return { prefix: DEFAULT_PHONE_PREFIX, number: '' };
  }

  const trimmed = fullPhone.trim();
  // Match longer prefixes first (+971 before +9)
  const sorted = [...GLOBAL_PHONE_PREFIXES].sort((a, b) => b.code.length - a.code.length);
  const matched = sorted.find((item) => trimmed.startsWith(item.code));

  if (!matched) {
    return { prefix: DEFAULT_PHONE_PREFIX, number: trimmed.replace(/^\+\d+\s*/, '') };
  }

  return {
    prefix: matched.code,
    number: trimmed.slice(matched.code.length).trim(),
  };
}

export function formatPhoneWithPrefix(prefix: string, localDigits: string): string {
  const cleaned = localDigits.replace(/[^\d]/g, '');
  return cleaned ? `${prefix} ${cleaned}` : '';
}

export function formatCurrency(amount: number, currency = 'PKR'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Returns YYYY-MM-DD in the user's local browser calendar without UTC midnight drift. */
export function getLocalTodayStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMonthStr(date: Date = new Date()): string {
  return getLocalTodayStr(date).slice(0, 7);
}
