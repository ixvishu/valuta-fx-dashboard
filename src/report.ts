import { change, sample, type Series } from './analysis.ts'

export type MonthResult = { year: string; month: number; start: number; end: number; value: number }
export function monthResults(dates: string[], series: Series): MonthResult[] {
  const points = sample(dates, 'Monthly')
  return points.slice(1).map((end, i) => {
    const start = points[i]
    return {
      year: dates[end].slice(0, 4),
      month: Number(dates[end].slice(5, 7)) - 1,
      start,
      end,
      value: change(series.rates[start], series.rates[end]),
    }
  })
}

export function breakdown(months: MonthResult[]) {
  const positive = months.filter((m) => m.value > 0).length
  const negative = months.filter((m) => m.value < 0).length
  return { positive, negative, flat: months.length - positive - negative, ratio: positive / months.length }
}
