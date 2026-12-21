import { useState, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronDown,
  Ellipsis,
  Expand,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
} from 'lucide-react'
import {
  change,
  day,
  last,
  movingAverage,
  presetRange,
  presets,
  rollingVolatility,
  sample,
  type Analysis,
  type Frequency,
  type Period,
  type Range,
  type Series,
} from './analysis'
import { colors, market, names, pct, pretty, rate, tone } from './data'
import { Chart, Navigator, Sparkline, type Line, type Unit } from './Chart'
import { Flag, Hint, Menu, Modal, Select } from './ui'

export const frequencies: Frequency[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']
export type Page = 'Dashboard' | 'Overview' | 'Time series' | 'Drawdowns' | 'Annual returns' | 'Data explorer' | 'Index numbers' | 'Cost of living' | 'Basket methods' | 'Seasonality' | 'Correlation'
export type Context = {
  data: Analysis
  period: Period | null
  setPeriod: (p: Period) => void
  setRange: (r: Range) => void
  earliest: number
  focus: string
  setFocus: (s: string) => void
  manage: (s: string) => void
  remove: (s: string) => void
  go: (page: Page, code?: string) => void
}

export function Cards({ data: { series, base }, period, manage, remove, go }: Context) {
  return (
    <section className={'cards count-' + series.length} aria-label="Currency snapshots">
      {series.map((s, i) => (
        <article key={s.code} className="panel card">
          <div className="row card-head">
            <Flag code={s.code} size={38} />
            <div className="names">
              <h2>{s.code}</h2>
              <span>{names[s.code][0]}</span>
            </div>
            <Menu label={s.code + ' options'} styleName="icon-btn" button={<Ellipsis size={20} />}>
              {(close) => (
                <>
                  <button
                    onClick={() => {
                      close()
                      go('Time series', s.code)
                    }}
                  >
                    <ChartNoAxesCombined />
                    View time series
                  </button>
                  <button
                    onClick={() => {
                      close()
                      go('Drawdowns', s.code)
                    }}
                  >
                    <TrendingDown />
                    View drawdowns
                  </button>
                  <button
                    onClick={() => {
                      close()
                      manage(s.code)
                    }}
                  >
                    <RefreshCw />
                    Replace currency
                  </button>
                  <button
                    disabled={series.length < 2}
                    onClick={() => {
                      close()
                      remove(s.code)
                    }}
                  >
                    <Trash2 />
                    Remove
                  </button>
                </>
              )}
            </Menu>
          </div>
          <div className="row card-bottom">
            <div>
              <div className="rate">
                {rate(last(s.rates))} <span>{base}</span>
              </div>
              <div className="row change">
                <span className={'badge ' + tone(s.net)}>
                  {s.net < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
                  {pct(s.net)}
                </span>
                <span>{period && period !== 'All' ? period + ' change' : 'Period change'}</span>
              </div>
            </div>
            <Sparkline color={colors[i]} values={s.rates} />
          </div>
        </article>
      ))}
    </section>
  )
}

export function Periods({ period, setPeriod }: Pick<Context, 'period' | 'setPeriod'>) {
  return (
    <div className="periods" aria-label="Date presets">
      {presets.map((p) => (
        <button
          key={p}
          className={p === period ? 'active' : ''}
          aria-pressed={p === period}
          onClick={() => setPeriod(p)}
        >
          {p}
        </button>
      ))}
    </div>
  )
}

function ChartPanel({
  ctx,
  title,
  hint,
  lines,
  unit,
  control,
  extra,
  allowAdd = false,
}: {
  ctx: Context
  title: string
  hint: string
  lines: Line[]
  unit: Unit
  control?: ReactNode
  extra?: ReactNode
  allowAdd?: boolean
}) {
  const [expanded, expand] = useState(false)
  const [highlight, setHighlight] = useState('')
  const [interval, setInterval] = useState<Frequency | 'Auto'>('Auto')
  const { dates, base, range, series } = ctx.data
  const auto: Frequency = dates.length < 520 ? 'Daily' : dates.length < 2000 ? 'Weekly' : 'Monthly'
  const freq = interval === 'Auto' ? auto : interval
  const ids = sample(dates, freq)
  const render = () => (
    <>
      <div className="row spread panel-top">
        <h2>
          {title} <Hint>{hint}</Hint>
        </h2>
        <div className="row options">
          {control}
          <Menu
            label={'Chart interval: ' + freq}
            styleName="control small"
            button={
              <>
                {freq}
                <ChevronDown size={14} />
              </>
            }
          >
            {(close) => (
              <>
                {(['Auto', ...frequencies] as const).map((f) => (
                  <button
                    className={f === interval ? 'chosen' : ''}
                    key={f}
                    onClick={() => {
                      setInterval(f)
                      close()
                    }}
                  >
                    {f === 'Auto' ? 'Auto (' + auto + ')' : f}
                  </button>
                ))}
              </>
            )}
          </Menu>
          {!expanded && (
            <button
              aria-label="Expand chart"
              title="Expand chart"
              className="control expand"
              onClick={() => expand(true)}
            >
              <Expand size={16} />
            </button>
          )}
        </div>
      </div>
      {extra}
      <div className="row spread chart-bar">
        <div className="row legend">
          {lines.map((l) => (
            <span
              key={l.name}
              onMouseEnter={() => setHighlight(l.name)}
              onMouseLeave={() => setHighlight('')}
            >
              <i className="dot" style={{ background: l.color }} />
              {l.name}
            </span>
          ))}
          {allowAdd && series.length < 6 && !expanded && (
            <button className="add" onClick={() => ctx.manage('add')}>
              <Plus size={15} />
              Add currency
            </button>
          )}
        </div>
        <Periods {...ctx} />
      </div>
      <Chart
        dates={ids.map((i) => dates[i])}
        lines={lines.map((l) => ({ ...l, values: ids.map((i) => l.values[i]) }))}
        unit={unit}
        highlight={highlight}
      />
      <Navigator
        range={range}
        base={base}
        code={allowAdd ? series[0].code : ctx.focus}
        earliest={ctx.earliest}
        onRange={ctx.setRange}
      />
    </>
  )
  return (
    <section className="panel chart-panel">
      {render()}
      {expanded && (
        <Modal
          title={pretty(dates[0]) + ' – ' + pretty(last(dates)) + ' · ' + base + ' base'}
          close={() => expand(false)}
          wide
        >
          <div className="expanded">{render()}</div>
        </Modal>
      )}
    </section>
  )
}

export function Overview(ctx: Context) {
  const {
    data: { series, dates, base },
  } = ctx
  const [view, setView] = useState('Change %')
  const lines = series.map((s, i) => ({
    name: s.code,
    color: colors[i],
    values:
      view === 'Change %'
        ? s.changes
        : view === 'Indexed'
          ? s.changes.map((c) => c + 100)
          : view === 'Exchange rate'
            ? s.rates
            : s.series,
  }))
  const hint =
    view === 'Change %'
      ? 'Cumulative change in the ' +
        base +
        ' value of one currency unit. Negative values indicate depreciation.'
      : view === 'Indexed'
        ? 'Each currency starts at 100. A value of 90 means a 10% loss.'
        : view === 'Exchange rate'
          ? 'Units of ' +
            base +
            ' per unit of each currency. Use Change % to compare currencies on different scales.'
          : 'Percentage below the highest value reached since the start date.'
  return (
    <>
      <Cards {...ctx} />
      <ChartPanel
        ctx={ctx}
        lines={lines}
        title="Performance over time"
        unit={view === 'Indexed' ? 'index' : view === 'Exchange rate' ? 'rate' : 'percent'}
        hint={hint}
        allowAdd
        control={
          <Select
            label="Measure"
            options={['Change %', 'Indexed', 'Exchange rate', 'Drawdown']}
            value={view}
            onChange={setView}
          />
        }
      />
      <section className="panel table-panel">
        <div className="row spread panel-top">
          <h2>
            Performance summary{' '}
            <Hint>
              Daily statistics for the selected date range. Annualized returns require a year of
              observations.
            </Hint>
          </h2>
          <button className="text-btn" onClick={() => ctx.go('Data explorer')}>
            View data <ArrowRight size={15} />
          </button>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Currency</th>
                <th>Start rate</th>
                <th>End rate</th>
                <th>Total change</th>
                <th>Annualized</th>
                <th>Volatility</th>
                <th>Max drawdown</th>
              </tr>
            </thead>
            <tbody>
              {series.map((s) => (
                <tr key={s.code}>
                  <td>
                    <button className="table-code" onClick={() => ctx.go('Time series', s.code)}>
                      <Flag code={s.code} />
                      {s.code}
                    </button>
                  </td>
                  <td>{rate(s.rates[0])}</td>
                  <td>{rate(last(s.rates))}</td>
                  <td className={tone(s.net)}>{pct(s.net)}</td>
                  <td className={tone(s.annual)}>{pct(s.annual)}</td>
                  <td>{pct(s.vol, 2, false)}</td>
                  <td>
                    <button className="negative link" onClick={() => ctx.go('Drawdowns', s.code)}>
                      {pct(s.maxDrawdown)}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          {dates.length.toLocaleString()} trading days · Rates in {base} per currency unit
        </div>
      </section>
      <Findings {...ctx} />
      <Horizons {...ctx} />
    </>
  )
}

function Horizons({ data: { base, series, range }, earliest, setRange }: Context) {
  const dates = market.dates.slice(0, range[1] + 1)
  const windows = (['1M', '6M', '1Y', '3Y', '5Y', '10Y'] as const).map((p) => {
    const [start] = presetRange(dates, 0, p)
    const targetDays = parseInt(p) * (p.endsWith('Y') ? 365.2425 : 30.44)
    const enoughHistory = start >= earliest && day(last(dates)) - day(dates[start]) >= targetDays - 6
    return { p, start, enoughHistory }
  })
  return (
    <section className="panel table-panel">
      <div className="panel-top">
        <h2>
          Trailing returns{' '}
          <Hint>
            Each column measures the change over a different period ending on the same date. Choose a column
            header to view that period.
          </Hint>
        </h2>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Currency</th>
              {windows.map((w) => (
                <th key={w.p}>
                  <button
                    className="text-btn"
                    disabled={!w.enoughHistory}
                    onClick={() => {
                      setRange([w.start, range[1]])
                      window.scrollTo({ top: 0 })
                    }}
                    title={w.enoughHistory ? 'From ' + pretty(dates[w.start]) : 'Insufficient history'}
                  >
                    {w.p}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.code}>
                <td>
                  <span className="row">
                    <Flag code={s.code} size={20} />
                    {s.code}
                  </span>
                </td>
                {windows.map((w) => {
                  const v = w.enoughHistory
                    ? change(market.rates[base][w.start] / market.rates[s.code][w.start], last(s.rates))
                    : NaN
                  return (
                    <td key={w.p} className={tone(v)}>
                      {pct(v)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        All windows end on {pretty(last(dates))}. Select a time horizon to update the chart. Dashes indicate
        limited shared history.
      </div>
    </section>
  )
}

function Findings({ data: { series, dates, base }, go }: Context) {
  const best = series.reduce((a, b) => (a.net >= b.net ? a : b))
  const worst = series.reduce((a, b) => (a.maxDrawdown <= b.maxDrawdown ? a : b))
  const drop = worst.episodes[0]
  const rank = series.length > 1 ? ' had the strongest return and ' : ' '
  const days = day(last(dates)) - day(dates[0])
  return (
    <section className="panel findings">
      <h2>Period insights</h2>
      <p>
        <b>{best.code}</b>
        {rank}
        {best.net === 0
          ? 'was unchanged'
          : (best.net > 0 ? 'gained ' : 'lost ') + pct(Math.abs(best.net), 2, false)}{' '}
        against {base} over {days.toLocaleString()} calendar {days === 1 ? 'day' : 'days'}.
      </p>
      {drop && (
        <p>
          <b>{worst.code}</b> had the deepest drawdown. It fell <b>{pct(-drop.depth, 2, false)}</b> from{' '}
          {pretty(dates[drop.peak])} to {pretty(dates[drop.trough])} and{' '}
          {drop.recovery === null
            ? 'had not recovered by the end of the period.'
            : 'regained its peak on ' + pretty(dates[drop.recovery]) + '.'}{' '}
          <button className="link" onClick={() => go('Drawdowns', worst.code)}>
            Explore drawdowns
          </button>
        </p>
      )}
    </section>
  )
}

function CurrencyTabs({ ctx, choose = true }: { ctx: Context; choose?: boolean }) {
  return (
    <div className="row tabs">
      {ctx.data.series.map((s) => (
        <button
          className={'control' + (choose && s.code === ctx.focus ? ' selected' : '')}
          key={s.code}
          onClick={() => (choose ? ctx.setFocus(s.code) : ctx.manage(s.code))}
        >
          <Flag code={s.code} size={19} />
          {s.code}
          {!choose && <RefreshCw size={13} />}
        </button>
      ))}
      {ctx.data.series.length < 6 && (
        <button className="add" onClick={() => ctx.manage('add')}>
          <Plus size={15} />
          Add currency
        </button>
      )}
      {choose && (
        <button className="text-btn" onClick={() => ctx.manage(ctx.focus)}>
          <RefreshCw size={14} />
          Replace {ctx.focus}
        </button>
      )}
    </div>
  )
}

function Metrics({ metrics }: { metrics: [string, string, string][] }) {
  return (
    <div className="metrics panel">
      {metrics.map(([title, value, caption]) => (
        <div key={title}>
          <span>{title}</span>
          <strong>{value}</strong>
          <small>{caption}</small>
        </div>
      ))}
    </div>
  )
}

export function TimeSeries(ctx: Context) {
  const [mode, set] = useState('Moving averages')
  const {
    dates,
    series,
    base,
    range: [start, end],
  } = ctx.data
  const s = series.find((l) => l.code === ctx.focus)!
  const first = Math.max(market.starts[s.code], market.starts[base], start - 200)
  const buffer = market.rates[base].slice(first, end + 1).map((r, i) => r / market.rates[s.code][first + i])
  const rolling = mode === 'Rolling volatility'
  const lines: Line[] = rolling ? [] : [{ name: s.code + ' / ' + base, color: colors[0], values: s.rates }]
  const windows = rolling ? [30, 90] : [50, 200]
  windows.forEach((n, i) => {
    const result = rolling ? rollingVolatility(buffer, n) : movingAverage(buffer, n)
    const values = result.slice(start - first)
    if (values.some(isFinite))
      lines.push({ name: n + 'D ' + (rolling ? 'vol.' : 'MA'), values, color: colors[rolling ? i : i + 1] })
  })
  return (
    <>
      <CurrencyTabs ctx={ctx} />
      <Metrics
        metrics={[
          ['Period change', pct(s.net), pretty(dates[0]) + ' – ' + pretty(last(dates))],
          ['Period high', rate(s.rates[s.high]), pretty(dates[s.high])],
          ['Period low', rate(s.rates[s.low]), pretty(dates[s.low])],
          ['Annualized volatility', pct(s.vol, 2, false), dates.length.toLocaleString() + ' observations'],
        ]}
      />
      <ChartPanel
        ctx={ctx}
        title={rolling ? 'Rolling volatility' : names[s.code][0] + ' trend'}
        hint={
          rolling
            ? 'Annualized volatility over the last 30 or 90 daily returns.'
            : 'Value in ' +
              base +
              ' per ' +
              s.code +
              ' with trailing averages over 50 and 200 trading days.'
        }
        lines={
          lines.length
            ? lines
            : [{ name: 'Insufficient history', color: colors[0], values: dates.map(() => NaN) }]
        }
        unit={rolling ? 'volatility' : 'rate'}
        control={
          <Select
            label="Time series view"
            value={mode}
            onChange={set}
            options={['Moving averages', 'Rolling volatility']}
          />
        }
      />
      <section className="panel findings">
        <h2>Trend analysis</h2>
        {lines.length < (rolling ? 2 : 3) && (
          <p>Some indicators need more history. Adjust the dates to include later observations.</p>
        )}
        <p>
          One {s.code} was worth{' '}
          <b>
            {rate(last(s.rates))} {base}
          </b>{' '}
          at the end of this period, {pct(s.net)} relative to {pretty(dates[0])}.
        </p>
        {lines.slice(rolling ? 0 : 1).map((l) => (
          <p key={l.name}>
            {rolling
              ? l.name + ' was ' + pct(last(l.values), 2, false) + ' at the end of the period.'
              : s.code +
                ' ended ' +
                pct(Math.abs(change(last(l.values), last(s.rates))), 2, false) +
                (last(s.rates) >= last(l.values) ? ' above ' : ' below ') +
                'its ' +
                parseInt(l.name) +
                '-day average of ' +
                rate(last(l.values)) +
                ' ' +
                base +
                '.'}
          </p>
        ))}
      </section>
    </>
  )
}

export function Drawdowns(ctx: Context) {
  const { dates, series } = ctx.data
  const s = series.find((l) => l.code === ctx.focus)!
  const episode = s.episodes[0]
  const [limit, setLimit] = useState(5)
  const duration = (a: number, b: number) => {
    const d = day(dates[b]) - day(dates[a])
    return d === 1 ? '1 day' : d + ' days'
  }
  return (
    <>
      <CurrencyTabs ctx={ctx} />
      <Metrics
        metrics={[
          [
            'Max drawdown',
            pct(s.maxDrawdown),
            episode ? duration(episode.peak, episode.trough) + ' to trough' : 'No declines',
          ],
          [
            'Peak before fall',
            episode ? rate(s.rates[episode.peak]) : '—',
            episode ? pretty(dates[episode.peak]) : '—',
          ],
          [
            'Trough',
            episode ? rate(s.rates[episode.trough]) : '—',
            episode ? pretty(dates[episode.trough]) : '—',
          ],
          [
            'Time to recover',
            episode
              ? episode.recovery === null
                ? 'Ongoing'
                : duration(episode.trough, episode.recovery)
              : '—',
            episode?.recovery ? pretty(dates[episode.recovery]) : 'As of ' + pretty(last(dates)),
          ],
        ]}
      />
      <ChartPanel
        ctx={ctx}
        title="Drawdown history"
        hint="Percentage below the running peak since the start of the selected range. A return to zero means the peak has been regained."
        allowAdd
        lines={series.map((l, i) => ({ name: l.code, color: colors[i], values: l.series }))}
        unit="percent"
      />
      <section className="panel table-panel">
        <div className="panel-top">
          <h2>
            {s.code} decline episodes{' '}
            <Hint>Ranked by the largest loss. Recovery time starts at the trough.</Hint>
          </h2>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Depth</th>
                <th>Peak date</th>
                <th>Trough date</th>
                <th>Time to trough</th>
                <th>Recovered</th>
                <th>Time to recover</th>
              </tr>
            </thead>
            <tbody>
              {s.episodes.slice(0, limit).map((e) => (
                <tr key={e.peak}>
                  <td className="negative">{pct(e.depth)}</td>
                  <td>{pretty(dates[e.peak])}</td>
                  <td>{pretty(dates[e.trough])}</td>
                  <td>{duration(e.peak, e.trough)}</td>
                  <td>{e.recovery === null ? 'Ongoing' : pretty(dates[e.recovery])}</td>
                  <td>{e.recovery === null ? '—' : duration(e.trough, e.recovery)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row spread table-foot">
          {s.episodes.length} declines during this period
          {s.episodes.length > limit && (
            <button className="text-btn" onClick={() => setLimit(limit + 10)}>
              Show more
            </button>
          )}
        </div>
      </section>
    </>
  )
}

export function Annual(ctx: Context) {
  const { dates, series } = ctx.data
  const s = series.find((l) => l.code === ctx.focus)!
  function intervals(freq: Frequency) {
    const points = sample(dates, freq)
    return points
      .slice(1)
      .map((b, i) => ({ a: points[i], b, key: dates[b].slice(0, freq === 'Yearly' ? 4 : 7) }))
  }
  const years = intervals('Yearly').reverse(),
    months = intervals('Monthly')
  const value = (line: Series, r: { a: number; b: number }) => change(line.rates[r.a], line.rates[r.b])
  return (
    <>
      <div className="row spread wrap">
        <CurrencyTabs ctx={ctx} />
        <Periods {...ctx} />
      </div>
      <section className="panel table-panel">
        <div className="panel-top">
          <h2>
            Returns by year{' '}
            <Hint>
              Change from the previous year’s final rate, or the first selected rate, to the final
              observation in that year.
            </Hint>
          </h2>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Year</th>
                {series.map((l) => (
                  <th key={l.code}>{l.code}</th>
                ))}
                <th>Start</th>
                <th>End</th>
              </tr>
            </thead>
            <tbody>
              {years.map((r) => (
                <tr key={r.key}>
                  <td>
                    <b>{r.key}</b>
                  </td>
                  {series.map((l) => (
                    <td key={l.code} className={tone(value(l, r))}>
                      {pct(value(l, r))}
                    </td>
                  ))}
                  <td>{pretty(dates[r.a])}</td>
                  <td>{pretty(dates[r.b])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          Returns against {ctx.data.base}. First and last years may be partial.
        </div>
      </section>
      <section className="panel table-panel">
        <div className="panel-top">
          <h2>
            {s.code} monthly returns{' '}
            <Hint>
              Green indicates gains and red indicates losses. Blank months have insufficient data within the
              date range.
            </Hint>
          </h2>
        </div>
        <div className="scroll">
          <table className="heat">
            <thead>
              <tr>
                <th>Year</th>
                {'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m) => (
                  <th key={m}>{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.key}>
                  <td>{y.key}</td>
                  {Array.from({ length: 12 }, (_, i) => {
                    const m = months.find((m) => m.key === y.key + '-' + String(i + 1).padStart(2, '0'))
                    if (!m) return <td key={i}>—</td>
                    const v = value(s, m)
                    return (
                      <td
                        key={i}
                        style={{
                          backgroundColor:
                            'rgba(' +
                            (v >= 0 ? '24,176,126' : '233,86,86') +
                            ',' +
                            Math.min(0.45, 0.045 + Math.abs(v) * 0.058) +
                            ')',
                        }}
                        title={pretty(dates[m.a]) + ' – ' + pretty(dates[m.b]) + ' · ' + pct(v)}
                      >
                        {pct(v, 1)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

export function Explorer({
  ctx,
  frequency,
  setFrequency,
  exportData,
}: {
  ctx: Context
  frequency: Frequency
  setFrequency: (v: Frequency) => void
  exportData: () => void
}) {
  const { dates, series, base } = ctx.data
  const [page, setPage] = useState(0)
  const [mode, setMode] = useState('Exchange rate')
  const [reverse, flip] = useState(true)
  const points = sample(dates, frequency)
  const ids = reverse ? points.slice().reverse() : points
  const pages = Math.ceil(ids.length / 20)
  const index = Math.min(page, pages - 1)
  return (
    <>
      <div className="row spread wrap">
        <CurrencyTabs ctx={ctx} choose={false} />
        <Periods {...ctx} />
      </div>
      <section className="panel table-panel">
        <div className="row spread panel-top wrap">
          <h2>
            Historical data{' '}
            <Hint>
              Period closes plus the initial baseline. Export includes all dates at this frequency.
            </Hint>
          </h2>
          <div className="row options">
            <Select
              label="Value"
              options={['Exchange rate', 'Change %', 'Drawdown']}
              value={mode}
              onChange={setMode}
            />
            <Select
              label="Frequency"
              options={frequencies}
              value={frequency}
              onChange={(v) => {
                setPage(0)
                setFrequency(v)
              }}
            />
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <button
                    className="sort"
                    onClick={() => {
                      flip(!reverse)
                      setPage(0)
                    }}
                  >
                    Date {reverse ? '↓' : '↑'}
                  </button>
                </th>
                {series.map((s) => (
                  <th key={s.code}>
                    {s.code} / {base}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ids.slice(index * 20, index * 20 + 20).map((i) => (
                <tr key={i}>
                  <td>{pretty(dates[i])}</td>
                  {series.map((s) => {
                    const v = mode === 'Change %' ? s.changes[i] : mode === 'Drawdown' ? s.series[i] : null
                    return (
                      <td key={s.code} className={v === null ? '' : tone(v)}>
                        {v === null ? rate(s.rates[i]) : pct(v)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-foot row spread wrap">
          <button className="text-btn" onClick={exportData}>
            Export {ids.length.toLocaleString()} rows
          </button>
          <div className="row pagination">
            <button className="control small" disabled={!index} onClick={() => setPage(index - 1)}>
              Previous
            </button>
            {index + 1} of {pages}
            <button
              className="control small"
              disabled={index === pages - 1}
              onClick={() => setPage(index + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
