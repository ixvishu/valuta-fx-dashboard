import csv from '../data/rates.csv?raw'
import { parseData } from './analysis'
export const market = parseData(csv)
export const names: Record<string, [string, string, string]> = {
  EUR: [
    'Euro',
    'Euro area France Germany Spain Italy Austria Belgium Cyprus Estonia Finland Greece Ireland Latvia Lithuania Luxembourg Malta Netherlands Portugal Slovakia Slovenia Croatia Bulgaria',
    'eu',
  ],
  USD: ['US Dollar', 'United States of America USA', 'us'],
  GBP: ['British Pound', 'United Kingdom UK England Sterling', 'gb'],
  JPY: ['Japanese Yen', 'Japan', 'jp'],
  INR: ['Indian Rupee', 'India', 'in'],
  CHF: ['Swiss Franc', 'Switzerland Liechtenstein', 'ch'],
  AUD: ['Australian Dollar', 'Australia', 'au'],
  CAD: ['Canadian Dollar', 'Canada', 'ca'],
  CNY: ['Chinese Yuan', 'China Renminbi', 'cn'],
  BRL: ['Brazilian Real', 'Brazil', 'br'],
  CZK: ['Czech Koruna', 'Czechia Czech Republic', 'cz'],
  DKK: ['Danish Krone', 'Denmark', 'dk'],
  HKD: ['Hong Kong Dollar', 'Hong Kong', 'hk'],
  HUF: ['Hungarian Forint', 'Hungary', 'hu'],
  IDR: ['Indonesian Rupiah', 'Indonesia', 'id'],
  ILS: ['Israeli Shekel', 'Israel', 'il'],
  ISK: ['Icelandic Króna', 'Iceland', 'is'],
  KRW: ['South Korean Won', 'South Korea', 'kr'],
  MXN: ['Mexican Peso', 'Mexico', 'mx'],
  MYR: ['Malaysian Ringgit', 'Malaysia', 'my'],
  NOK: ['Norwegian Krone', 'Norway', 'no'],
  NZD: ['New Zealand Dollar', 'New Zealand', 'nz'],
  PHP: ['Philippine Peso', 'Philippines', 'ph'],
  PLN: ['Polish Złoty', 'Poland', 'pl'],
  RON: ['Romanian Leu', 'Romania', 'ro'],
  SEK: ['Swedish Krona', 'Sweden', 'se'],
  SGD: ['Singapore Dollar', 'Singapore', 'sg'],
  THB: ['Thai Baht', 'Thailand', 'th'],
  TRY: ['Turkish Lira', 'Turkey Türkiye', 'tr'],
  ZAR: ['South African Rand', 'South Africa', 'za'],
}

export const colors = ['#049c73', '#7960e8', '#f18a28', '#1c86d8', '#dd4f90', '#988133']
export function pretty(
  date: string,
  opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
) {
  return new Date(date).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })
}
export function rate(n: number) {
  if (!isFinite(n)) return '—'
  const decimals = n >= 1000 ? 2 : n >= 0.1 ? 4 : n >= 0.01 ? 5 : Math.max(6, 3 - Math.floor(Math.log10(n)))
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}
export function pct(n: number, digits = 2, sign = true) {
  if (!isFinite(n)) return '—'
  const abs = Math.abs(n).toFixed(digits)
  return (+abs === 0 ? '' : n < 0 ? '−' : sign ? '+' : '') + abs + '%'
}
export function tone(v: number) {
  return v > 0 ? 'positive' : v < 0 ? 'negative' : ''
}
