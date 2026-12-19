export type Market = { dates: string[]; rates: Record<string, number[]>; starts: Record<string, number> }
export type Range = [number, number]
export const presets = ['1M', '6M', 'YTD', '1Y', '3Y', '5Y', '10Y', 'All'] as const
export type Period = (typeof presets)[number]
export type Frequency = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly'
export const day = (iso: string) => Date.parse(iso) / 86400000
export const last = <T>(arr: T[]) => arr[arr.length - 1]
export const change = (first: number, end: number) => (end / first - 1) * 100

export function parseData(csv: string): Market {
  const [header, ...rows] = csv.trim().split(/\r?\n/)
  const codes = header.split(',').slice(1)
  const dates: string[] = []
  const rates: Market['rates'] = Object.fromEntries(codes.map((c) => [c, []]))
  const starts: Market['starts'] = {}
  rows.forEach((row, i) => {
    const [date, ...values] = row.split(',')
    dates.push(date)
    codes.forEach((c, j) => {
      rates[c].push(Number(values[j]) || NaN)
      if (values[j] && !(c in starts)) starts[c] = i
    })
  })
  return { dates, rates, starts }
}

export function presetRange(dates: string[], earliest: number, p: Period): Range {
  const end = dates.length - 1
  if (p === 'All') return [earliest, end]
  const d = new Date(dates[end])
  if (p === 'YTD') {
    const firstThisYear = dates.findIndex((s) => s >= d.getUTCFullYear() + '-01-01')
    return [Math.max(earliest, firstThisYear - 1), end]
  }
  const months = parseInt(p) * (p.endsWith('Y') ? 12 : 1)
  const date = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() - months, 1)
  d.setUTCDate(Math.min(date, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()))
  const target = d.toISOString().slice(0, 10)
  return [
    Math.max(
      earliest,
      Math.min(
        end - 1,
        dates.findIndex((s) => s >= target),
      ),
    ),
    end,
  ]
}

// Return the first observation as the baseline and the last observation of each period.
export function sample(dates: string[], freq: Frequency) {
  function key(s: string) {
    switch (freq) {
      case 'Daily':
        return s
      case 'Weekly':
        return Math.floor((day(s) + 3) / 7)
      case 'Monthly':
        return s.slice(0, 7)
      case 'Quarterly':
        return s.slice(0, 4) + 'Q' + Math.ceil(Number(s.slice(5, 7)) / 3)
      case 'Yearly':
        return s.slice(0, 4)
    }
  }
  const indices: number[] = []
  dates.forEach((s, i) => {
    if (!i || i === dates.length - 1 || key(s) !== key(dates[i + 1])) indices.push(i)
  })
  return indices
}

export function movingAverage(values: number[], n: number) {
  let total = 0
  return values.map((v, i) => {
    total += v
    if (i >= n) total -= values[i - n]
    return i + 1 >= n ? total / n : NaN
  })
}
function std(values: number[]) {
  if (values.length < 2) return NaN
  const mean = values.reduce((s, v) => s + v, 0) / values.length
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1))
}
export function rollingVolatility(values: number[], window: number) {
  const returns = values.slice(1).map((v, i) => Math.log(v / values[i]))
  return values.map((_, i) => (i < window ? NaN : std(returns.slice(i - window, i)) * Math.sqrt(252) * 100))
}

export type Episode = { peak: number; trough: number; recovery: number | null; depth: number }
export function drawdowns(rates: number[]) {
  let peak = 0
  let current: Episode | null = null
  const episodes: Episode[] = []
  const series = rates.map((rate, i) => {
    if (rate >= rates[peak]) {
      if (current) current.recovery = i
      peak = i
      current = null
      return 0
    }
    const depth = change(rates[peak], rate)
    if (!current) {
      current = { peak, trough: i, recovery: null, depth }
      episodes.push(current)
    } else if (depth < current.depth) {
      current.trough = i
      current.depth = depth
    }
    return depth
  })
  return { series, episodes: episodes.sort((a, b) => a.depth - b.depth) }
}

export function statistics(dates: string[], rates: number[]) {
  const returns = rates.slice(1).map((v, i) => Math.log(v / rates[i]))
  const span = day(last(dates)) - day(dates[0])
  const { series, episodes } = drawdowns(rates)
  return {
    rates,
    series,
    episodes,
    maxDrawdown: episodes[0]?.depth ?? 0,
    high: rates.indexOf(Math.max(...rates)),
    low: rates.indexOf(Math.min(...rates)),
    changes: rates.map((r) => change(rates[0], r)),
    net: change(rates[0], last(rates)),
    annual: span >= 365 ? ((last(rates) / rates[0]) ** (365.2425 / span) - 1) * 100 : NaN,
    vol: std(returns) * Math.sqrt(252) * 100,
  }
}
export function analyze(market: Market, base: string, currencies: string[], range: Range) {
  const [start, end] = range
  const dates = market.dates.slice(start, end + 1)
  const series = currencies.map((code) => {
    // The ECB supplies local units per euro. Divide to get base units per local unit.
    const rates = dates.map((_, i) => market.rates[base][i + start] / market.rates[code][i + start])
    return { code, ...statistics(dates, rates) }
  })
  return { dates, series, base, range }
}
export type Analysis = ReturnType<typeof analyze>
export type Series = Analysis['series'][number]
