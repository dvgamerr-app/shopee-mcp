import { LOCALE } from '../browser/session.js';

// Shopee reports prices as the real amount × 100000, with no currency symbol
// and no indication of how many decimals a currency actually uses. Both the
// search and product tools render prices, so the table lives here rather than
// being duplicated (they drifted once already: the product tool kept formatting
// Malaysian prices with Indonesian rules, printing "MYR 163,03" for RM163.03).

interface CurrencyFormat {
  symbol: string;
  locale: string;
  decimals: number;
  /** Decimals to show when the amount is not whole (฿12.50), else `decimals`. */
  fractionDecimals?: number;
}

const CURRENCY_FORMATS: Record<string, CurrencyFormat> = {
  // Baht prices are usually whole, but satang do occur: ฿199, ฿12.50.
  THB: { symbol: '฿', locale: 'th-TH', decimals: 0, fractionDecimals: 2 },
  IDR: { symbol: 'Rp', locale: 'id-ID', decimals: 0 },
  MYR: { symbol: 'RM', locale: 'en-MY', decimals: 2 },
  SGD: { symbol: 'S$', locale: 'en-SG', decimals: 2 },
  TWD: { symbol: 'NT$', locale: 'zh-TW', decimals: 0 },
};

/** Render a raw Shopee price (real amount × 100000) for display. */
export function formatPrice(raw: number, currency = 'IDR'): string {
  const amount = raw / 100000;
  const fmt = CURRENCY_FORMATS[currency];
  // Unknown currency: show the code rather than guess at a symbol or precision.
  if (!fmt) return `${currency} ${amount.toLocaleString(LOCALE)}`;
  const decimals =
    fmt.fractionDecimals !== undefined && !Number.isInteger(amount)
      ? fmt.fractionDecimals
      : fmt.decimals;
  return `${fmt.symbol}${amount.toLocaleString(fmt.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/**
 * Render a count (sold, followers, ratings, stock…) with the region's digit
 * grouping. Thai and English group with "," where Indonesian uses ".", so a
 * fixed locale would print 2,634 as "2.634", which reads as a decimal.
 */
export function formatCount(n: number): string {
  return n.toLocaleString(LOCALE);
}
