import { last, sample, type Analysis, type Frequency } from './analysis'
type Row = (number | string)[]
function download(data: Analysis, name: string, rows: Row[]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) =>
          typeof cell === 'string' ? cell : isFinite(cell) ? Number(cell.toPrecision(11)) : '',
        )
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = ['Valuta', name, data.base, data.dates[0], last(data.dates)].join('_') + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export function exportRates(data: Analysis, freq: Frequency = 'Daily') {
  const { dates, base, series } = data
  const headers = [
    'Date',
    ...series.flatMap((s) => [
      base + '_per_' + s.code,
      s.code + '_return_since_start_pct',
      s.code + '_drawdown_pct',
    ]),
  ]
  download(data, freq, [
    headers,
    ...sample(dates, freq).map((i) => [
      dates[i],
      ...series.flatMap((s) => [s.rates[i], s.changes[i], s.series[i]]),
    ]),
  ])
}
export function exportSummary(data: Analysis) {
  const { series, base, dates } = data
  download(data, 'Summary', [
    [
      'Currency',
      'Base',
      'Start_date',
      'End_date',
      'Start_rate',
      'End_rate',
      'Change_pct',
      'Annualized_pct',
      'Volatility_pct',
      'Max_drawdown_pct',
      'Peak',
      'Trough',
      'Recovered',
    ],
    ...series.map((s) => {
      const e = s.episodes[0]
      return [
        s.code,
        base,
        dates[0],
        last(dates),
        s.rates[0],
        last(s.rates),
        s.net,
        s.annual,
        s.vol,
        s.maxDrawdown,
        e ? dates[e.peak] : '',
        e ? dates[e.trough] : '',
        e?.recovery ? dates[e.recovery] : '',
      ]
    }),
  ])
}
export function exportDrawdowns(data: Analysis) {
  const { dates, series, base } = data
  download(data, 'Drawdowns', [
    ['Currency', 'Base', 'Decline_pct', 'Peak', 'Peak_rate', 'Trough', 'Trough_rate', 'Recovery_date'],
    ...series.flatMap((s) =>
      s.episodes.map((e) => [
        s.code,
        base,
        e.depth,
        dates[e.peak],
        s.rates[e.peak],
        dates[e.trough],
        s.rates[e.trough],
        e.recovery ? dates[e.recovery] : '',
      ]),
    ),
  ])
}
