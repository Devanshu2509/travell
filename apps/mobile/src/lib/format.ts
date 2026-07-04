import type { Money } from '../api/types';

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

/** Format minor-unit money into a display string, e.g. { 150000, INR } → "₹1,500". */
export function formatPrice({ amount, currency }: Money): string {
  const major = amount / 100;
  const rounded = Number.isInteger(major) ? major : Math.round(major * 100) / 100;
  const symbol = CURRENCY_SYMBOLS[currency];
  const number = rounded.toLocaleString();
  return symbol ? `${symbol}${number}` : `${number} ${currency}`;
}

/** Format a minute count, e.g. 90 → "1h 30m", 45 → "45 min", 120 → "2h". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}
