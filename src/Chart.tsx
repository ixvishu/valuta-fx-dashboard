import { useId, useRef, useState, useLayoutEffect } from 'react'
import { day, last, type Range } from './analysis'
import { market, pretty, rate, pct } from './data'

export type Line = { name: string; values: number[]; color: string; dashed?: boolean }
export type Unit = 'percent' | 'rate' | 'index' | 'volatility'
function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 880, height: 300 })
  useLayoutEffect(() => {
    const el = ref.current!
    function resize() {
      if (el.clientWidth > 0) setSize({ width: el.clientWidth, height: el.clientHeight })
    }
    const obs = new ResizeObserver(resize)
    obs.observe(el)
    resize()
    return () => obs.disconnect()
  }, [])
  return { ref, ...size }
}

function path(values: number[], x: (i: number) => number, y: (v: number) => number, indices?: number[]) {
  let pen = false,
    d = ''
  for (const i of indices ?? values.keys()) {
    if (!isFinite(values[i])) {
      pen = false
      continue
    }
    d += (pen ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(values[i]).toFixed(2)
    pen = true
  }
  return d
}

function sampleIndices(n: number, max: number) {
  const count = Math.max(2, Math.min(Math.floor(max), n))
  return Array.from({ length: count }, (_, i) => Math.round(((n - 1) * i) / (count - 1)))
}
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const id = useId()
  const points = sampleIndices(values.length, 55)
  const data = points.map((i) => values[i])
  const low = Math.min(...data),
    high = Math.max(...data)
  const d = path(
    data,
    (i) => (i * 128) / (data.length - 1),
    (v) => 44 - (39 * (v - low)) / (high - low || 1),
  )
  return (
    <svg className="spark" viewBox="0 0 128 55" aria-hidden preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".21" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + 'L128 55H0Z'} fill={'url(#' + id + ')'} />
      <path
        d={d}
        stroke={color}
        fill="none"
        strokeWidth="1.85"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function niceTicks(bottom: number, top: number, n: number) {
  if (bottom === top) {
    const pad = Math.abs(top) * 0.01 || 1
    top += pad
    bottom -= pad
  }
  const rough = (top - bottom) / n
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((a) => a * power >= rough)! * power
  const low = Math.floor(bottom / step),
    high = Math.ceil(top / step)
  return Array.from({ length: high - low + 1 }, (_, i) => (low + i) * step)
}
function timeTicks(start: number, end: number, width: number) {
  const count = Math.max(2, Math.floor(width / (width < 500 ? 82 : 101)))
  const span = end - start
  const months = span / 30.44
  const ticks: { x: number; text: string }[] = []
  if (months / count < 0.8) {
    const steps = Math.min(Math.max(1, Math.round(span / 2)), count)
    for (let i = 0; i <= steps; i++) {
      const x = start + Math.round((span * i) / steps)
      ticks.push({
        x,
        text: pretty(new Date(x * 86400000).toISOString(), { month: 'short', day: 'numeric' }),
      })
    }
  } else {
    const step =
      [1, 2, 3, 4, 6, 12, 24, 36, 48, 60, 96, 120, 180].find((s) => s >= months / (count + 0.5)) || 180
    const begin = new Date(start * 86400000)
    let m = begin.getUTCFullYear() * 12 + begin.getUTCMonth()
    m = Math.ceil(m / step) * step
    for (; ; m += step) {
      const date = new Date(Date.UTC(Math.floor(m / 12), m % 12, 1))
      const x = date.getTime() / 86400000
      if (x > end) break
      if (x >= start)
        ticks.push({
          x,
          text: pretty(
            date.toISOString(),
            step < 12 ? { month: 'short', year: 'numeric' } : { year: 'numeric' },
          ),
        })
    }
  }
  return ticks
}

export function Chart({
  dates,
  lines,
  unit,
  highlight,
  compact = false,
}: {
  dates: string[]
  lines: Line[]
  unit: Unit
  highlight?: string
  compact?: boolean
}) {
  const { width: w, height: h, ref } = useSize()
  const [hover, setHover] = useState<number | null>(null)
  const small = w < 580
  const fmt = (v: number) =>
    unit === 'rate' ? rate(v) : unit === 'index' ? v.toFixed(2) : pct(v, 2, unit !== 'volatility')
  const finite = lines.flatMap((l) => l.values.filter(Number.isFinite))
  const ticks = finite.length
    ? niceTicks(Math.min(...finite), Math.max(...finite), compact ? 3 : 5)
    : [0, 1]
  const step = ticks[1] - ticks[0]
  const digits =
    Math.min(12, Math.max(0, Math.ceil(-Math.log10(step)))) +
    (Math.abs(((step * 10 ** Math.max(0, Math.ceil(-Math.log10(step)))) % 1) - 0.5) < 0.001 ? 1 : 0)
  const label = (v: number) =>
    unit === 'percent' || unit === 'volatility' ? pct(v, digits, false) : v.toFixed(digits)
  const left = Math.max(small ? 42 : 48, Math.max(...ticks.map((v) => label(v).length)) * 8 + 19)
  const endLabels = !small && !compact
  const right =
    w - (endLabels ? Math.max(82, ...lines.map((l) => fmt(last(l.values)).length * 7.3 + 29)) : 12)
  const top = 14,
    bottom = h - 35
  const times = dates.map(day),
    start = times[0],
    end = last(times)
  const xPos = (x: number) => left + ((x - start) / (end - start)) * (right - left)
  const x = (i: number) => xPos(times[i])
  const y = (v: number) => bottom - ((v - ticks[0]) / (last(ticks) - ticks[0])) * (bottom - top)
  const active = hover !== null && hover < dates.length ? hover : null
  const focus = (pixel: number) => {
    let best = 0
    for (let i = 1; i < dates.length; i++) if (Math.abs(x(i) - pixel) < Math.abs(x(best) - pixel)) best = i
    setHover(best)
  }
  const ends = lines
    .filter((l) => isFinite(last(l.values)))
    .map((l) => ({ ...l, y: y(last(l.values)) }))
    .sort((a, b) => a.y - b.y)
  ends.forEach((v, i) => {
    if (i) v.y = Math.max(v.y, ends[i - 1].y + 26)
  })
  for (let i = ends.length - 1; i >= 0; i--)
    ends[i].y = Math.min(ends[i].y, i === ends.length - 1 ? bottom : ends[i + 1].y - 26)
  const indices = sampleIndices(dates.length, Math.max(2, (right - left) * 1.6))
  if (!finite.length)
    return (
      <div ref={ref} className="note">
        Insufficient observations for this indicator.
      </div>
    )
  return (
    <div
      ref={ref}
      className={'chart' + (compact ? ' compact' : '')}
      tabIndex={0}
      role="group"
      aria-label={
        lines.map((l) => l.name).join(', ') +
        ' from ' +
        pretty(dates[0]) +
        ' to ' +
        pretty(last(dates)) +
        '. Use arrow keys to explore.'
      }
      onPointerMove={(e) => focus(e.clientX - e.currentTarget.getBoundingClientRect().left)}
      onPointerDown={(e) => focus(e.clientX - e.currentTarget.getBoundingClientRect().left)}
      onPointerLeave={() => setHover(null)}
      onBlur={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setHover(null)
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          setHover((p) =>
            Math.max(
              0,
              Math.min(
                dates.length - 1,
                (p ?? (e.key === 'ArrowLeft' ? dates.length : -1)) + (e.key === 'ArrowLeft' ? -1 : 1),
              ),
            ),
          )
        }
      }}
    >
      <svg width="100%" height="100%" aria-hidden>
        {ticks.map((t) => (
          <g key={t}>
            <text x={left - 13} y={y(t) + 4} textAnchor="end">
              {label(t)}
            </text>
            <line
              x1={left}
              x2={right}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? '#aabbb5' : '#dce4e1'}
              strokeDasharray={t === 0 ? '5 4' : '3 4'}
            />
          </g>
        ))}
        {timeTicks(start, end, right - left).map((t) => (
          <text key={t.x} x={Math.max(32, Math.min(w - 33, xPos(t.x)))} y={h - 6} textAnchor="middle">
            {t.text}
          </text>
        ))}
        {lines.map((l) => (
          <path
            key={l.name}
            stroke={l.color}
            d={path(l.values, x, y, indices)}
            strokeWidth={highlight === l.name ? 2.8 : l.dashed ? 1.9 : 2.15}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
            opacity={!highlight || highlight === l.name ? 1 : 0.16}
            strokeDasharray={l.dashed ? '6 4' : undefined}
          />
        ))}
        {ends.map((l) => (
          <g key={l.name} opacity={!highlight || highlight === l.name ? 1 : 0.3}>
            <circle
              cx={right}
              cy={y(last(l.values))}
              fill={l.color}
              r={4.5}
              stroke="white"
              strokeWidth={1.5}
            />
            {endLabels && (
              <>
                <rect
                  x={right + 12}
                  y={l.y - 11.5}
                  width={w - right - 13}
                  height={23}
                  rx={6}
                  fill={l.color}
                  opacity=".11"
                />
                <text
                  x={(w + right + 11) / 2}
                  y={l.y + 4}
                  textAnchor="middle"
                  className="endpoint"
                  style={{ fill: l.color }}
                >
                  {fmt(last(l.values))}
                </text>
              </>
            )}
          </g>
        ))}
        {active !== null && (
          <>
            <line
              x1={x(active)}
              x2={x(active)}
              y1={top}
              y2={bottom}
              stroke="#778d87"
              strokeDasharray="4 3"
            />
            {lines.map(
              (l) =>
                isFinite(l.values[active]) && (
                  <circle
                    key={l.name}
                    cx={x(active)}
                    cy={y(l.values[active])}
                    fill={l.color}
                    r="4.5"
                    stroke="white"
                    strokeWidth="2"
                  />
                ),
            )}
          </>
        )}
      </svg>
      {active !== null && (
        <div
          className="chart-tip"
          aria-live="polite"
          style={{ left: Math.max(0, Math.min(w - 179, x(active) + (x(active) > w * 0.56 ? -190 : 14))) }}
        >
          <strong>{pretty(dates[active])}</strong>
          {lines.map((l) => (
            <div className="row" key={l.name}>
              <i className="dot" style={{ background: l.color }} />
              {l.name}
              <b>{isFinite(l.values[active]) ? fmt(l.values[active]) : '—'}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Navigator({
  range,
  earliest,
  base,
  code,
  onRange,
}: {
  range: Range
  earliest: number
  base: string
  code: string
  onRange: (range: Range) => void
}) {
  const [pending, setPending] = useState<Range | null>(null)
  const drag = useRef<{ pixel: number; mode: string } | null>(null)
  const pos = pending ?? range
  const { width, ref } = useSize()
  const pad = Math.max(5, Math.round((range[1] - range[0]) * 0.25))
  const lo = Math.max(range[0] - pad, earliest),
    hi = Math.min(range[1] + pad, market.dates.length - 1)
  const x = (i: number) => 9 + ((i - lo) * (width - 18)) / (hi - lo)
  const points = sampleIndices(hi - lo + 1, Math.max(60, width / 2))
  const values = points.map((i) => market.rates[base][lo + i] / market.rates[code][lo + i])
  const min = Math.min(...values),
    max = Math.max(...values)
  const d = path(
    values,
    (i) => x(points[i] + lo),
    (v) => 34 - (28 * (v - min)) / (max - min || 1),
  )
  const update = (mode: string, delta: number): Range => {
    const [a, b] = range
    if (mode === 'start') return [Math.min(b - 1, Math.max(lo, a + delta)), b]
    if (mode === 'end') return [a, Math.max(a + 1, Math.min(hi, b + delta))]
    const shift = Math.min(hi - b, Math.max(lo - a, delta))
    return [a + shift, b + shift]
  }
  const clip = useId()
  return (
    <div
      className="navigator"
      ref={ref}
      title={'Drag to adjust the date range · ' + code + ' / ' + base}
      onPointerDown={(e) => {
        const local = e.clientX - e.currentTarget.getBoundingClientRect().left
        const mode =
          Math.abs(local - x(range[0])) < 10
            ? 'start'
            : Math.abs(local - x(range[1])) < 10
              ? 'end'
              : local < x(range[0])
                ? 'start'
                : local > x(range[1])
                  ? 'end'
                  : 'pan'
        drag.current = { mode, pixel: mode === 'pan' ? local : x(mode === 'start' ? range[0] : range[1]) }
        e.currentTarget.setPointerCapture(e.pointerId)
        setPending(update(mode, Math.round(((local - drag.current.pixel) * (hi - lo)) / (width - 18))))
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const delta =
          ((e.clientX - e.currentTarget.getBoundingClientRect().left - drag.current.pixel) * (hi - lo)) /
          (width - 18)
        setPending(update(drag.current.mode, Math.round(delta)))
      }}
      onPointerCancel={() => {
        drag.current = null
        setPending(null)
      }}
      onPointerUp={() => {
        if (pending && (pending[0] !== range[0] || pending[1] !== range[1])) onRange(pending)
        setPending(null)
        drag.current = null
      }}
    >
      <svg width="100%" height="40" aria-hidden>
        <clipPath id={clip}>
          <rect x={x(pos[0])} y="0" width={x(pos[1]) - x(pos[0])} height="40" />
        </clipPath>
        <path d={d + 'V40H9Z'} fill="#edf1f0" />
        <path d={d} fill="none" stroke="#c4cfcb" strokeWidth="1.2" />
        <g clipPath={'url(#' + clip + ')'}>
          <rect className="pan" width="100%" height="40" rx="4" fill="#ebf8f4" />
          <path d={d + 'V40H9Z'} fill="#d5efe6" />
          <path d={d} fill="none" stroke="#6dbca5" strokeWidth="1.2" />
          <path d={'M0 .5H' + width + 'M0 39.5H' + width} stroke="#91cebb" />
        </g>
      </svg>
      {pos.map((p, i) => (
        <button
          key={i}
          className="grip"
          aria-label={i ? 'Range end' : 'Range start'}
          style={{ left: x(p) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              onRange(
                update(i ? 'end' : 'start', (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 20 : 1)),
              )
            }
          }}
        >
          <span />
        </button>
      ))}
      {pending && (
        <div className="pending">
          {pretty(market.dates[pos[0]])} – {pretty(market.dates[pos[1]])}
        </div>
      )}
    </div>
  )
}
