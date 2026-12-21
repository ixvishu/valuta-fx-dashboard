import { useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  ArrowUpRight,
  Expand,
  ListFilter,
  RotateCcw,
  Search,
  TrendingDown,
  TrendingUp,
  Undo2,
} from 'lucide-react'
import { change, last, sample, type Range } from './analysis'
import { breakdown, monthResults, type MonthResult } from './report'
import { colors, market, names, pct, pretty, rate, tone } from './data'
import { Chart, Sparkline } from './Chart'
import { Periods, type Context } from './Dashboard'
import { Flag, Hint, Modal, Select } from './ui'
import './report.css'

export function CurrencyFilter({
  ctx,
  close,
  apply,
}: {
  ctx: Context
  close: () => void
  apply: (selection: string[]) => void
}) {
  const [search, query] = useState('')
  const [selection, select] = useState(ctx.data.series.map((s) => s.code))
  const matches = Object.keys(names).filter(
    (c) =>
      c !== ctx.data.base && [c, ...names[c]].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )
  function toggle(c: string) {
    select(selection.includes(c) ? selection.filter((k) => k !== c) : [...selection, c])
  }
  return (
    <Modal title="Compare currencies" close={close}>
      <label className="search">
        <Search size={17} />
        <input
          autoFocus
          type="search"
          placeholder="Search country or currency"
          value={search}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      <div className="row spread selection-count">
        <span>
          {selection.length} of 6 selected against {ctx.data.base}
        </span>
        <button className="text-btn" onClick={() => select([])}>
          Clear all
        </button>
      </div>
      <div className="picker multi-select">
        {matches.map((c) => (
          <button
            key={c}
            aria-pressed={selection.includes(c)}
            disabled={selection.length >= 6 && !selection.includes(c)}
            onClick={() => toggle(c)}
          >
            <i>{selection.includes(c) && <Check size={13} />}</i>
            <Flag code={c} />
            <strong>{c}</strong>
            {names[c][0]}
            <small>Since {market.dates[market.starts[c]].slice(0, 4)}</small>
          </button>
        ))}
        {matches.length === 0 && (
          <p className="note">No matching currency. Choose a currency other than {ctx.data.base}.</p>
        )}
      </div>
      <div className="row actions">
        <button className="control" onClick={close}>
          Cancel
        </button>
        <button className="control primary" disabled={!selection.length} onClick={() => apply(selection)}>
          Apply filters
        </button>
      </div>
    </Modal>
  )
}

function KPIs({ ctx }: { ctx: Context }) {
  const { series, base, dates } = ctx.data
  const s = series.find((s) => s.code === ctx.focus)!
  const e = s.episodes[0]
  return (
    <section className="report-cards" aria-label={s.code + ' key figures'}>
      <button className="panel kpi" onClick={() => ctx.go('Time series', s.code)}>
        <span className="row">
          <Flag code={s.code} />
          {s.code} / {base}
          <ArrowUpRight size={15} />
        </span>
        <strong>{rate(last(s.rates))}</strong>
        <small>{names[s.code][0]}</small>
        {rate(last(s.rates)).length <= 7 && (
          <Sparkline color="#7ff3d4" values={s.rates} />
        )}
      </button>
      <button className="panel kpi" onClick={() => ctx.go('Annual returns', s.code)}>
        <span className="row">
          <i
            className="kpi-icon"
            style={s.net < 0 ? { color: '#dd604e', background: '#ffedea' } : undefined}
          >
            {s.net >= 0 ? <TrendingUp /> : <TrendingDown />}
          </i>
          Total return
        </span>
        <strong className={tone(s.net)}>{pct(s.net)}</strong>
        <small>{isFinite(s.annual) ? pct(s.annual) + ' annualized' : dates.length + ' trading days'}</small>
      </button>
      <button className="panel kpi" onClick={() => ctx.go('Drawdowns', s.code)}>
        <span className="row">
          <i className="kpi-icon">
            <TrendingDown />
          </i>
          Max drawdown
        </span>
        <strong>{pct(s.maxDrawdown)}</strong>
        <small>{e ? 'Low on ' + pretty(dates[e.trough]) : 'No declines'}</small>
      </button>
      <button className="panel kpi" onClick={() => ctx.go('Time series', s.code)}>
        <span className="row">
          <i className="kpi-icon">
            <Activity />
          </i>
          Volatility
        </span>
        <strong>{pct(s.vol, 2, false)}</strong>
        <small>{isFinite(s.vol) ? 'Annualized · daily returns' : 'Needs 3 trading days'}</small>
      </button>
    </section>
  )
}

function Trends({ ctx }: { ctx: Context }) {
  const [view, setView] = useState('Change %')
  const [expanded, expand] = useState(false)
  const [hover, setHover] = useState('')
  const { dates, series, base } = ctx.data
  const freq = dates.length > 2000 ? 'Monthly' : dates.length > 500 ? 'Weekly' : 'Daily'
  const ids = sample(dates, freq)
  const lines = series.map((s, i) => ({
    name: s.code,
    color: colors[i],
    values: ids.map((k) =>
      view === 'Drawdown' ? s.series[k] : view === 'Indexed' ? 100 + s.changes[k] : s.changes[k],
    ),
  }))
  const visual = (wide = false) => (
    <>
      <div className="row spread report-top">
        <h2>
          Currency trends{' '}
          <Hint>
            {freq} observations against {base}. Select a currency in the legend to update its metrics and
            monthly returns.
          </Hint>
        </h2>
        <div className="row">
          <Select
            label="Trend measure"
            value={view}
            options={['Change %', 'Drawdown', 'Indexed']}
            onChange={setView}
          />
          {!wide && (
            <button className="control expand" aria-label="Expand chart" onClick={() => expand(true)}>
              <Expand size={15} />
            </button>
          )}
        </div>
      </div>
      <div className="row report-legend">
        {lines.map((l) => (
          <button
            key={l.name}
            aria-pressed={ctx.focus === l.name}
            onClick={() => ctx.setFocus(l.name)}
            onMouseEnter={() => setHover(l.name)}
            onMouseLeave={() => setHover('')}
          >
            <i className="dot" style={{ background: l.color }} />
            {l.name}
          </button>
        ))}
        <span>{freq}</span>
      </div>
      <Chart
        dates={ids.map((i) => dates[i])}
        lines={lines}
        unit={view === 'Indexed' ? 'index' : 'percent'}
        highlight={hover}
      />
    </>
  )
  return (
    <section className="panel report-block trend-block">
      {visual()}
      {expanded && (
        <Modal
          title={pretty(dates[0]) + ' – ' + pretty(last(dates)) + ' · ' + base}
          close={() => expand(false)}
          wide
        >
          <div className="expanded">{visual(true)}</div>
        </Modal>
      )}
    </section>
  )
}

type Direction = 'Gains' | 'Losses' | 'Unchanged' | 'All'
const classify = (m: MonthResult) => (m.value > 0 ? 'Gains' : m.value < 0 ? 'Losses' : 'Unchanged')

function Distribution({
  months,
  focus,
  direction,
  filter,
}: {
  months: MonthResult[]
  focus: string
  direction: Direction
  filter: (d: Direction) => void
}) {
  const { positive, negative, flat, ratio } = breakdown(months)
  const parts: [Direction, number, string][] = [
    ['Gains', positive, '#079775'],
    ['Losses', negative, '#ef836e'],
    ['Unchanged', flat, '#acbcb7'],
  ]
  let start = 0
  const choose = (d: Direction) => filter(d === direction ? 'All' : d)
  return (
    <section className="panel report-block distribution">
      <div className="row spread report-top">
        <h2>
          Monthly outcomes{' '}
          <Hint>
            Share of months when {focus} gained or lost value. Select a segment to highlight matching months
            below. Partial months count.
          </Hint>
        </h2>
        <small className="tag">{focus}</small>
      </div>
      <div className="ring-wrap">
        <svg viewBox="0 0 200 200" aria-label="Distribution of monthly returns">
          {parts.map(([label, n, color]) => {
            if (!n) return null
            const size = (100 * n) / months.length
            const a = start
            start += size
            const gap = size === 100 ? 0 : Math.min(0.55, size / 4)
            return (
              <circle
                key={label}
                r="81"
                cx="100"
                cy="100"
                fill="none"
                pathLength="100"
                transform="rotate(-90 100 100)"
                stroke={color}
                strokeWidth={direction === label ? 29 : 25}
                strokeDasharray={String(size - gap) + ' ' + String(100 - size + gap)}
                strokeDashoffset={-a}
                opacity={direction === 'All' || direction === label ? 1 : 0.28}
                onClick={() => choose(label)}
              >
                <title>
                  {n} months · {label}
                </title>
              </circle>
            )
          })}
        </svg>
        <div>
          <strong>{pct(ratio * 100, 0, false)}</strong>
          <span>Positive months</span>
        </div>
      </div>
      <div className="segments">
        {parts
          .filter(([l, n]) => l !== 'Unchanged' || n > 0)
          .map(([label, n, color]) => (
            <button
              key={label}
              disabled={!n}
              aria-pressed={direction === label}
              onClick={() => choose(label)}
            >
              <i className="dot" style={{ background: color }} />
              {label} <b>{n}</b>
            </button>
          ))}
      </div>
      <div className="monthly-mean">
        <span>Average monthly return</span>
        <b className={tone(months.reduce((a, m) => a + m.value, 0))}>
          {pct(months.reduce((a, m) => a + m.value, 0) / months.length)}
        </b>
      </div>
    </section>
  )
}

function Matrix({
  ctx,
  months,
  direction,
  drill,
  filter,
}: {
  ctx: Context
  months: MonthResult[]
  direction: Direction
  drill: (start: number, end: number) => void
  filter: (d: Direction) => void
}) {
  const { series, dates } = ctx.data
  const s = series.find((item) => item.code === ctx.focus)!
  const groups = Array.from(new Set(months.map((m) => m.year)))
    .reverse()
    .map((year) => months.filter((m) => m.year === year))
  const columns = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
  return (
    <section className="panel report-block matrix">
      <div className="row spread report-top">
        <h2>
          Monthly returns{' '}
          <Hint>
            Select a month or year to drill into that period, starting with the previous close when
            available. Darker shading means a larger change.
          </Hint>
        </h2>
        <div className="row">
          {direction !== 'All' && (
            <button className="clear-segment" onClick={() => filter('All')}>
              {direction} ×
            </button>
          )}
          <small className="tag">{s.code}</small>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Year</th>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const { year, start } = group[0]
              const end = last(group).end
              const total = change(s.rates[start], s.rates[end])
              return (
                <tr key={year}>
                  <td>
                    <button
                      className="year"
                      aria-label={'Drill into ' + year}
                      onClick={() => drill(start, end)}
                    >
                      {year}
                    </button>
                  </td>
                  {columns.map((c, i) => {
                    const m = group.find((m) => m.month === i)
                    if (!m)
                      return (
                        <td key={c} className="empty">
                          ·
                        </td>
                      )
                    const a = Math.min(0.59, 0.06 + Math.abs(m.value) * 0.102)
                    const color = m.value >= 0 ? '8,170,121' : '249,117,93'
                    const desc =
                      c +
                      ' ' +
                      year +
                      ' · ' +
                      pct(m.value) +
                      ' (' +
                      pretty(dates[m.start]) +
                      ' – ' +
                      pretty(dates[m.end]) +
                      ')'
                    return (
                      <td key={c}>
                        <button
                          title={desc}
                          aria-label={desc}
                          className={direction !== 'All' && classify(m) !== direction ? 'muted-cell' : ''}
                          style={{ background: 'rgba(' + color + ',' + a + ')' }}
                          onClick={() => drill(m.start, m.end)}
                        >
                          {pct(m.value, 1)}
                        </button>
                      </td>
                    )
                  })}
                  <td>
                    <button className={tone(total)} onClick={() => drill(start, end)}>
                      {pct(total, 1)}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="matrix-key">
        <span>Loss</span>
        <i />
        <span>Gain</span>
        <span>First and last periods may be partial.</span>
      </div>
    </section>
  )
}

function Ranking({ ctx }: { ctx: Context }) {
  const [metric, setMetric] = useState('Return')
  const field = metric === 'Return' ? 'net' : metric === 'Drawdown' ? 'maxDrawdown' : 'vol'
  const sorted = [...ctx.data.series].sort((a, b) => b[field] - a[field])
  const extent = Math.max(0.01, ...sorted.map((s) => Math.abs(s[field])).filter(isFinite))
  const positive = sorted.some((s) => s[field] > 0)
  const negative = sorted.some((s) => s[field] < 0)
  const origin = negative && positive ? 50 : negative ? 100 : 0
  return (
    <section className="panel report-block ranking">
      <div className="row spread report-top">
        <h2>
          Ranking{' '}
          <Hint>
            Select a currency to update the report. Drawdowns show the worst decline during the selected
            period.
          </Hint>
        </h2>
        <Select
          label="Rank by"
          options={['Return', 'Drawdown', 'Volatility']}
          value={metric}
          onChange={setMetric}
        />
      </div>
      <div className="rank-list">
        {sorted.map((s) => {
          const value = s[field]
          const width = isFinite(value) ? (Math.abs(value) / extent) * (origin === 50 ? 50 : 100) : 0
          return (
            <button key={s.code} aria-pressed={s.code === ctx.focus} onClick={() => ctx.setFocus(s.code)}>
              <Flag code={s.code} size={19} />
              {s.code}
              <span className="bar-track">
                <i style={{ left: origin + '%' }} />
                <b
                  style={{
                    width: width + '%',
                    left: (value < 0 ? origin - width : origin) + '%',
                    background: field === 'vol' ? '#8171d4' : value < 0 ? '#ef836e' : '#079775',
                  }}
                />
              </span>
              <span>{pct(value, 2, field !== 'vol')}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function Report({ ctx, edit, reset, quick }: { quick: ReactNode; ctx: Context; edit: () => void; reset: () => void }) {
  const { dates, series, range } = ctx.data
  const focus = series.find((s) => s.code === ctx.focus)!
  const months = monthResults(dates, focus)
  const [selection, setSelection] = useState<{ key: string; direction: Direction }>()
  const key = [ctx.focus, ctx.data.base, ...range].join('-')
  const direction = key === selection?.key ? selection.direction : 'All'
  const filter = (direction: Direction) => setSelection({ key, direction })
  const [history, remember] = useState<{ previous: Range; next: Range }[]>([])
  const back = last(history)
  const undo = back && back.next.join() === range.join() && back.previous[0] >= ctx.earliest
  function drill(start: number, end: number) {
    const next: Range = [range[0] + start, range[0] + end]
    if (next.join() === range.join()) {
      ctx.go('Time series')
      return
    }
    remember([...(undo ? history : []), { previous: range, next }])
    ctx.setRange(next)
    filter('All')
    window.scrollTo({ top: 0 })
  }
  return (
    <>
      <div className="report-filters row spread">
        <div className="row report-fx">
          <button className="control" onClick={edit}>
            <ListFilter size={16} />
            Currencies
            <ChevronDown size={14} />
          </button>
          {series.map((s) => (
            <button
              className="fx-chip"
              key={s.code}
              aria-pressed={ctx.focus === s.code}
              onClick={() => ctx.setFocus(s.code)}
            >
              <Flag code={s.code} size={18} />
              {s.code}
            </button>
          ))}
        </div>
        <div className="row report-periods">
          <Periods {...ctx} />
          <button className="icon-btn" title="Reset dashboard" aria-label="Reset dashboard" onClick={reset}>
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      {undo && (
        <div className="row drill-state">
          <button
            className="text-btn"
            onClick={() => {
              ctx.setRange(back.previous)
              remember(history.slice(0, -1))
            }}
          >
            <Undo2 size={15} />
            Back to previous period
          </button>
          <span>{dates.length.toLocaleString()} observations</span>
        </div>
      )}
      <KPIs ctx={ctx} />
      {quick}
      <div className="report-grid">
        <Trends ctx={ctx} />
        <Distribution months={months} direction={direction} filter={filter} focus={ctx.focus} />
        <Matrix ctx={ctx} months={months} direction={direction} drill={drill} filter={filter} />
        <Ranking ctx={ctx} />
      </div>
      <div className="row spread report-foot">
        <span>
          {dates.length.toLocaleString()} observations · {ctx.data.base} per unit · {pretty(dates[0])} –{' '}
          {pretty(last(dates))}
        </span>
        <button className="text-btn" onClick={() => ctx.go('Data explorer')}>
          View data <ArrowRight size={14} />
        </button>
      </div>
    </>
  )
}
