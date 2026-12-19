import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  analyze,
  parseData,
  drawdowns,
  movingAverage,
  rollingVolatility,
  sample,
  statistics,
  presetRange,
} from '../src/analysis.ts'

const near = (actual, target) => assert.ok(Math.abs(actual - target) < 1e-8, actual + ' vs ' + target)
const market = parseData(readFileSync(new URL('../data/rates.csv', import.meta.url), 'utf8'))
test('snapshot has strictly increasing dates and continuous positive quotes after each start', () => {
  assert.equal(Object.keys(market.rates).length, 30)
  assert.equal(market.dates[0], '1999-01-04')
  assert.ok(market.dates.every((s, i) => !i || market.dates[i - 1] < s))
  for (const [code, rates] of Object.entries(market.rates)) {
    assert.equal(rates.length, market.dates.length)
    assert.ok(rates.slice(market.starts[code]).every((n) => Number.isFinite(n) && n > 0))
  }
  assert.ok(market.rates.EUR.every((r) => r === 1))
})
test('crosses are valued in reference units per selected unit and show depreciation', () => {
  const fake = parseData('Date,EUR,USD,JPY\n2020-01-01,1,1.20,120\n2021-01-01,1,1.08,135')
  const {
    series: [eur, jpy],
  } = analyze(fake, 'USD', ['EUR', 'JPY'], [0, 1])
  near(eur.net, -10)
  near(jpy.net, -20)
  near(jpy.rates[1], 0.008)
  near(analyze(fake, 'JPY', ['USD'], [0, 1]).series[0].net, 25)
})
test('peak, trough, full recovery and an unrecovered drawdown', () => {
  const { episodes, series } = drawdowns([100, 100, 80, 70, 91, 100, 110, 99])
  assert.deepEqual(
    episodes.map((e) => [e.peak, e.trough, e.recovery]),
    [
      [1, 3, 5],
      [6, 7, null],
    ],
  )
  near(episodes[0].depth, -30)
  near(episodes[1].depth, -10)
  near(series[5], 0)
  assert.deepEqual(drawdowns([1, 2, 3]).episodes, [])
})
test('annualized log volatility, moving averages and short histories', () => {
  const rates = [1, Math.exp(0.01), 1]
  const s = statistics(['2020-01-01', '2020-01-02', '2020-01-03'], rates)
  near(s.vol, Math.sqrt(2 * 252))
  assert.ok(Number.isNaN(s.annual))
  assert.deepEqual(movingAverage([10, 14, 22], 2), [NaN, 12, 18])
  near(rollingVolatility(rates, 2)[2], s.vol)
  near(statistics(['2020-01-01', '2022-01-01'], [1, 1.21]).annual, 100 * (1.21 ** (365.2425 / 731) - 1))
})
test('sampling retains initial baseline and last observation in each group', () => {
  const dates = ['2023-12-27', '2023-12-29', '2024-01-02', '2024-01-04', '2024-01-30', '2024-02-29']
  assert.deepEqual(sample(dates, 'Monthly'), [0, 1, 4, 5])
  assert.deepEqual(sample(dates, 'Yearly'), [0, 1, 5])
  assert.deepEqual(sample(dates, 'Weekly'), [0, 1, 3, 4, 5])
  assert.deepEqual(sample(dates, 'Quarterly'), [0, 1, 5])
  assert.deepEqual(presetRange(dates, 0, 'YTD'), [1, 5])
  assert.deepEqual(presetRange(dates, 3, 'All'), [3, 5])
})
test('one-month presets clamp to leap-month end', () => {
  assert.deepEqual(presetRange(['2024-02-28', '2024-02-29', '2024-03-01', '2024-03-31'], 0, '1M'), [1, 3])
})
test('reference observation from first ECB publication', () => {
  const {
    series: [euro, yen],
  } = analyze(market, 'USD', ['EUR', 'JPY'], [0, 1])
  near(euro.rates[0], 1.1789)
  near(yen.rates[0], 1.1789 / 133.73)
})

import { breakdown, monthResults } from '../src/report.ts'
test('monthly dashboard totals include partial periods and compound to the full return', () => {
  const { dates, series } = analyze(
    market,
    'USD',
    ['EUR', 'GBP', 'INR', 'JPY'],
    presetRange(market.dates, market.starts.INR, '3Y'),
  )
  for (const s of series) {
    const months = monthResults(dates, s)
    const stats = breakdown(months)
    assert.equal(stats.positive + stats.negative + stats.flat, months.length)
    near(months.reduce((value, m) => value * (1 + m.value / 100), 100) - 100, s.net)
    for (const month of months) {
      const drill = analyze(
        market,
        'USD',
        [s.code],
        [market.dates.indexOf(dates[month.start]), market.dates.indexOf(dates[month.end])],
      )
      near(drill.series[0].net, month.value)
    }
  }
})

test('flat months stay separate from gains and losses', () => {
  const dates = ['2022-01-03', '2022-01-31', '2022-02-28', '2022-03-31']
  const months = monthResults(dates, { rates: [1, 1.2, 1.2, 1.1] })
  assert.deepEqual(breakdown(months), { positive: 1, negative: 1, flat: 1, ratio: 1 / 3 })
})
