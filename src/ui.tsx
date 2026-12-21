import { useState, useRef, useEffect, type ReactNode } from 'react'
import { Check, ChevronDown, CircleHelp, Info, Search, X } from 'lucide-react'
import { flags } from './flags'
import { market, names, pretty } from './data'
import { last, type Range } from './analysis'

export function Flag({ code, size = 22 }: { code: string; size?: number }) {
  return (
    <span className="flag" style={{ width: size, height: size }}>
      <img src={flags[names[code][2]]} alt="" />
    </span>
  )
}
export function Menu({
  label,
  button,
  children,
  styleName = '',
  left = false,
}: {
  label: string
  button: ReactNode
  children: (close: () => void) => ReactNode
  styleName?: string
  left?: boolean
}) {
  const [open, set] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape') set(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="menu" ref={ref}>
      <button aria-label={label} aria-expanded={open} className={styleName} onClick={() => set(!open)}>
        {button}
      </button>
      {open && (
        <div className={'menu-content' + (left ? ' align-left' : '')}>{children(() => set(false))}</div>
      )}
    </div>
  )
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  styleName = '',
}: {
  label: string
  value: T
  options: readonly T[]
  onChange: (v: T) => void
  icon?: ReactNode
  styleName?: string
}) {
  return (
    <Menu
      label={label + ': ' + value}
      styleName={'control small ' + styleName}
      button={
        <>
          {icon}
          {value}
          <ChevronDown size={14} />
        </>
      }
    >
      {(close) =>
        options.map((v) => (
          <button
            key={v}
            className={v === value ? 'chosen' : ''}
            onClick={() => {
              onChange(v)
              close()
            }}
          >
            {v}
            {v === value && <Check size={15} />}
          </button>
        ))
      }
    </Menu>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <span className="hint" tabIndex={0} aria-label="More information">
      <Info size={15} />
      <span role="tooltip">{children}</span>
    </span>
  )
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="dialog-body">
        <div className="row spread dialog-head">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon-btn" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function CurrencyPicker({
  base,
  codes,
  action,
  close,
  pick,
}: {
  base: string
  codes: string[]
  action: string
  close: () => void
  pick: (s: string) => void
}) {
  const [query, set] = useState('')
  const list = Object.keys(names).filter((c) =>
    [c, ...names[c]].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <Modal
      title={
        action === 'base' ? 'Choose base currency' : action === 'add' ? 'Add currency' : 'Replace ' + action
      }
      close={close}
    >
      <label className="search">
        <Search size={18} />
        <input
          autoFocus
          type="search"
          value={query}
          placeholder="Search by currency or country"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="picker">
        {list.map((code) => {
          const used = action !== 'base' && codes.includes(code)
          const start = market.dates[market.starts[code]]
          return (
            <button key={code} disabled={code === base || used} onClick={() => pick(code)}>
              <Flag code={code} size={25} />
              <strong>{code}</strong> {names[code][0]}
              <small>{code === base ? 'Base' : used ? 'Selected' : 'Since ' + start.slice(0, 4)}</small>
            </button>
          )
        })}
        {!list.length && <p className="note">No matching currency in this ECB dataset.</p>}
      </div>
    </Modal>
  )
}

export function DatePicker({
  range,
  min,
  close,
  apply,
}: {
  range: Range
  min: number
  close: () => void
  apply: (value: Range) => void
}) {
  const { dates } = market
  const [from, setFrom] = useState(dates[range[0]])
  const [to, setTo] = useState(dates[range[1]])
  const start = dates.findIndex((d) => d >= from)
  const end = dates.findLastIndex((d) => d <= to)
  const low = dates[min],
    high = last(dates)
  const years = Array.from(new Set(dates.slice(min).map((d) => d.slice(0, 4)))).reverse()
  const valid = from >= low && to <= high && start >= min && end > start
  return (
    <Modal title="Choose date range" close={close}>
      <form
        className="dates-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) apply([start, end])
        }}
      >
        <p className="note">
          Shared history from {pretty(low)} to {pretty(high)}.
        </p>
        <div className="date-pair">
          <label>
            Start date
            <input
              type="date"
              required
              value={from}
              min={low}
              max={high}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            End date
            <input
              type="date"
              required
              value={to}
              min={low}
              max={high}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
        <h3>Jump to a year</h3>
        <div className="year-grid">
          {years.map((y) => {
            const a = y + '-01-01' < low ? low : y + '-01-01'
            const b = y + '-12-31' > high ? high : y + '-12-31'
            return (
              <button
                type="button"
                key={y}
                className={a === from && b === to ? 'active' : ''}
                onClick={() => {
                  setFrom(a)
                  setTo(b)
                }}
              >
                {y}
              </button>
            )
          })}
        </div>
        <p className={valid ? 'note' : 'error'}>
          {valid
            ? (end - start + 1).toLocaleString() +
              ' trading days · ' +
              pretty(dates[start]) +
              ' – ' +
              pretty(dates[end])
            : 'Select a range with at least two available trading days.'}
        </p>
        <div className="row actions">
          <button type="button" className="control" onClick={close}>
            Cancel
          </button>
          <button className="control primary" disabled={!valid}>
            Apply range
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function Guide({ close }: { close: () => void }) {
  return (
    <Modal title="Methodology" close={close} wide>
      <div className="guide">
        <h3>
          <CircleHelp size={17} /> What does a falling line mean?
        </h3>
        <p>
          Rates show the value of <b>one unit of the selected currency</b> in the base currency. With USD as
          the base, an exchange rate of 1.10 for EUR means €1 buys $1.10. A fall to $0.99 is a 10%
          depreciation against USD. Domestic purchasing power and inflation are outside this measure.
        </p>
        <h3>Source and coverage</h3>
        <p>
          Source:{' '}
          <a
            target="_blank"
            href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"
            rel="noreferrer"
          >
            European Central Bank euro reference rates
          </a>
          , {pretty(market.dates[0])} – {pretty(last(market.dates))}. This is an offline snapshot of
          indicative daily reference rates. For cross rates, divide the base units per euro by the selected
          currency units per euro. One euro equals one EUR.
        </p>
        <p>
          Only shared publication dates are used. Some series start later. Icelandic króna coverage starts
          in 2018 after a data gap. Weekends and holidays are skipped. Presets end at the latest
          observation. YTD starts with the previous year’s final observation. Custom dates use the first and
          last available observations within the interval.
        </p>
        <h3>Returns and volatility</h3>
        <p>
          Change = (ending rate / starting rate − 1) × 100. An index starts at 100. Annualized return
          compounds this ratio to a year of 365.2425 days and is shown only for periods of at least 365
          days. Annualized volatility is the sample standard deviation of daily log returns times √252. It
          requires at least two returns.
        </p>
        <p>
          Weekly, monthly, quarterly and yearly values use the final observation of each period, retaining
          the range start as the baseline. Calendar returns use the prior period’s close when available.
          First and final periods can be partial. Charts may sample the path for readability. Summary
          metrics always use daily data.
        </p>
        <h3>Index numbers</h3>
        <p>Fixed base compares a price to one reference date. A link relative compares consecutive prices. Chain base multiplies these links from 100. For one unchanged series their product telescopes to the fixed-base index. A changing basket can break this equality.</p>
        <h3>Consumer prices and wages</h3>
        <p>Cost of living uses World Bank annual CPI levels as an inflation proxy. National baskets differ. Rebasing compares changes and cannot tell you which city is cheaper. Basket methods is a separate editable exercise with illustrative prices and quantities. The price and quantity subscripts 0 and 1 denote the base and comparison periods.</p>
        <h3>Seasonality and correlation</h3>
        <p>Use at least 36 complete months for seasonal decomposition. The link-relative worksheet chains average monthly changes from January, adjusts for drift and scales all twelve indices to total 1,200. A two-sided moving average needs six future months, so the backtest fits only past rates. Correlations use matched log changes. A shared denominator can create co-movement.</p>
        <h3>Drawdowns and trends</h3>
        <p>
          Drawdown is the percentage below the highest rate reached since the selected start. Each episode
          runs from the last peak to the first subsequent observation at or above that peak. Durations use
          calendar days. An open decline has no observed recovery by the end date.
        </p>
        <p>
          Moving averages use trailing observations and rolling volatility uses trailing daily returns.
          These can include data before the visible range. Missing lookback periods appear as gaps. All
          calculations describe historical prices and exclude interest, fees and spreads.
        </p>
      </div>
    </Modal>
  )
}
