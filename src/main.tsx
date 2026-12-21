import { useMemo, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight, Calculator, ShoppingBasket, Wallet, ChartScatter, CalendarRange,
  BookOpen,
  CalendarDays,
  ChartColumn,
  ChartSpline,
  ChevronDown,
  Database,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  PanelsTopLeft,
  Menu as MenuIcon,
  Printer,
  TrendingDown,
  X,
} from 'lucide-react'
import { analyze, last, presetRange, presets, type Frequency, type Period, type Range } from './analysis'
import { market, pretty } from './data'
import { Annual, Drawdowns, Explorer, Overview, TimeSeries, type Context, type Page } from './Dashboard'
import { CurrencyPicker, DatePicker, Flag, Guide, Menu } from './ui'
import { exportRates, exportSummary, exportDrawdowns } from './export'
import './style.css'
import { Report, CurrencyFilter } from './Report'
import { demo } from './statistics'
import { Study, QuickStudy, studyPages } from './Studies'
import './studies.css'

function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 40 36" fill="none" width="38" height="35" aria-hidden>
        <path fill="#6cf1bd" d="M1 4h8.8L20 29.3 18.6 33h-6.1z" />
        <path fill="#34ce9b" d="M13.1 4h8.6l3.2 8.1-4.3 10.7z" />
        <path fill="#83f6cc" d="M28.7 4H38L26.2 33h-6.9l-1.1-2.9z" />
      </svg>
      Valuta
    </div>
  )
}

function Contours() {
  return (
    <svg viewBox="0 0 240 300" preserveAspectRatio="none" className="contours" aria-hidden>
      <defs>
        <linearGradient id="waves" x1="0" x2="0.1" y1="0" y2="1">
          <stop stopColor="#39d99b" stopOpacity=".03" />
          <stop offset=".48" stopColor="#3cd8a6" stopOpacity=".62" />
          <stop offset="1" stopColor="#149874" stopOpacity=".03" />
        </linearGradient>
      </defs>
      {Array.from({ length: 44 }, (_, i) => {
        const t = i / 43
        return (
          <path
            key={i}
            d={`M-20 ${55 + 160 * t} C ${44 - 55 * t} ${-80 + 290 * t},${115 - 20 * t} ${262 + 65 * t},${181 + 16 * t} ${136 + 61 * t} S 232 ${38 + 265 * t}, 279 ${99 + 178 * t}`}
            stroke="url(#waves)"
            strokeWidth=".8"
            fill="none"
          />
        )
      })}
    </svg>
  )
}

const pages: Record<Page, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  Overview: PanelsTopLeft,
  'Time series': ChartSpline,
  Drawdowns: TrendingDown,
  'Annual returns': ChartColumn,
  'Data explorer': Database,
  'Index numbers': Calculator,
  'Cost of living': Wallet,
  'Basket methods': ShoppingBasket,
  'Seasonality': CalendarRange,
  'Correlation': ChartScatter,
}

const defaults = ['INR', 'EUR', 'GBP', 'JPY']
function readFilters() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  const base = Object.hasOwn(market.rates, params.get('base') || '') ? params.get('base')! : 'USD'
  const selected = [...new Set((params.get('compare') || '').split(','))]
    .filter((c) => c !== base && Object.hasOwn(market.rates, c))
    .slice(0, 6)
  const codes = selected.length ? selected : defaults.filter((c) => c !== base)
  const focus = codes.includes(params.get('focus') || '') ? params.get('focus')! : codes[0]
  const page = Object.hasOwn(pages, params.get('page') || '') ? (params.get('page') as Page) : 'Dashboard'
  const from = market.dates.indexOf(params.get('from') || '')
  const to = market.dates.indexOf(params.get('to') || '')
  const earliest = Math.max(...[base, ...codes].map((c) => market.starts[c]))
  const valid = from >= earliest && to > from
  const custom: Range = valid ? [from, to] : [earliest, market.dates.length - 1]
  const period = valid ? null : presets.find((p) => p === params.get('period')) || '5Y'
  return { page, base, codes, focus, period, custom }
}
const initial = readFilters()
function App() {
  const [items, setItems] = useState(demo)
  const [page, setPage] = useState<Page>(initial.page)
  const [base, setBase] = useState(initial.base)
  const [codes, setCodes] = useState(initial.codes)
  const [focus, setFocus] = useState(initial.focus)
  const [resetIndex, setResetIndex] = useState(0)
  function reset() {
    setCodes(defaults)
    setBase('USD')
    setFocus(defaults[0])
    setPeriod('5Y')
    announce('')
    setResetIndex((i) => i + 1)
  }
  const [picker, manage] = useState('')
  const [showDates, pickDates] = useState(false)
  const [guide, openGuide] = useState(false)
  const [nav, setNav] = useState(false)
  const [period, setPeriod] = useState<Period | null>(initial.period)
  const [custom, setCustom] = useState<Range>(initial.custom)
  const [frequency, setFrequency] = useState<Frequency>('Daily')
  const [notice, announce] = useState('')
  const earliest = Math.max(...[base, ...codes].map((c) => market.starts[c]))
  const range = period ? presetRange(market.dates, earliest, period) : custom
  const clipped = period && period !== 'All' && presetRange(market.dates, 0, period)[0] < earliest
  function choosePeriod(p: Period) {
    if (p !== 'All' && presetRange(market.dates, 0, p)[0] < earliest) {
      announce('Showing all shared history from ' + pretty(market.dates[earliest]) + '.')
    }
    setPeriod(p)
  }
  const data = useMemo(() => analyze(market, base, codes, range), [base, codes, range[0], range[1]])
  useEffect(() => {
    if (!['http:', 'https:'].includes(window.location.protocol)) return
    const params = new URLSearchParams({ page, base, compare: codes.join(','), focus })
    if (period) params.set('period', period)
    else {
      params.set('from', market.dates[custom[0]])
      params.set('to', market.dates[custom[1]])
    }
    const hash = '#' + params.toString()
    if (window.location.hash !== hash) history.replaceState(null, '', hash)
  }, [page, base, codes, focus, period, custom])
  const standalone = page === 'Cost of living' || page === 'Basket methods'
  const study = studyPages.includes(page)
  const title =
    page === 'Dashboard' ? 'Currency dashboard' : page === 'Overview' ? 'Currency overview' : page
  const setRange = (r: Range) => {
    setPeriod(null)
    setCustom(r)
    pickDates(false)
  }
  const go = (p: Page, code?: string) => {
    setPage(p)
    setNav(false)
    if (code) setFocus(code)
    window.scrollTo({ top: 0 })
  }
  const remove = (c: string) => {
    const next = codes.filter((k) => k !== c)
    if (!next.length) return
    setCodes(next)
    if (c === focus) setFocus(next[0])
  }
  function pick(c: string) {
    const newBase = picker === 'base' ? c : base
    const next =
      picker === 'base'
        ? codes.map((k) => (k === c ? base : k))
        : picker === 'add'
          ? [...codes, c]
          : codes.map((k) => (k === picker ? c : k))
    const nextFocus = picker !== 'base' ? c : !next.includes(focus) ? base : focus
    applySelection(next, newBase, nextFocus)
  }
  function applySelection(
    next: string[],
    newBase = base,
    nextFocus = next.includes(focus) ? focus : next[0],
  ) {
    const min = Math.max(...[newBase, ...next].map((k) => market.starts[k]))
    const messages = []
    if (picker === 'base' && codes.includes(newBase))
      messages.push(base + ' replaced ' + newBase + ' in the comparison.')
    if (min > range[0]) {
      messages.push('Shared history starts ' + pretty(market.dates[min]) + '.')
      if (!period) {
        if (range[1] <= min) {
          setPeriod('All')
          messages.push('Showing all shared dates.')
        } else setCustom([min, range[1]])
      }
    }
    setFocus(nextFocus)
    announce(messages.join(' '))
    setBase(newBase)
    setCodes(next)
    manage('')
  }
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => announce(''), 6000)
    return () => clearTimeout(t)
  }, [notice])
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') setNav(false)
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])
  const ctx: Context = {
    data,
    period: clipped ? 'All' : period,
    setPeriod: choosePeriod,
    earliest,
    focus,
    setFocus,
    manage,
    remove,
    go,
    setRange,
  }
  const navButton = (p: Page) => {
    const Icon = pages[p]
    return (
      <button
        key={p}
        className={page === p ? 'nav-link current' : 'nav-link'}
        aria-current={page === p ? 'page' : undefined}
        onClick={() => go(p)}
      >
        <Icon />
        {p}
      </button>
    )
  }
  const exportData = () => exportRates(data, page === 'Data explorer' ? frequency : 'Daily')
  return (
    <>
      <header className="mobile">
        <Brand />
        <button aria-label="Open navigation" className="icon-btn" onClick={() => setNav(true)}>
          <MenuIcon />
        </button>
      </header>
      {nav && <div className="shade" onClick={() => setNav(false)} />}
      <aside className={nav ? 'opened' : ''}>
        <div className="row spread">
          <Brand />
          <button
            aria-label="Close navigation"
            onClick={() => setNav(false)}
            className="icon-btn mobile-close"
          >
            <X />
          </button>
        </div>
        <nav>
          <h3>Exchange rates</h3>
          {(Object.keys(pages) as Page[]).slice(0, 5).map(navButton)}
          <h3>Statistics lab</h3>
          {studyPages.map(navButton)}
          <h3>Resources</h3>
          {navButton('Data explorer')}
          <button
            className="nav-link"
            onClick={() => {
              setNav(false)
              openGuide(true)
            }}
          >
            <BookOpen />
            Methodology
            <ArrowUpRight className="nav-arrow" />
          </button>
        </nav>
        <div className="side-art">
          <Contours />
        </div>
        <div className="source">
          <div className="row">
            <i />
            ECB reference rates
          </div>
          <div>Data through {pretty(last(market.dates))}</div>
        </div>
      </aside>
      <main>
        <div className={page === 'Dashboard' ? 'workspace report-page' : study ? 'workspace study' : 'workspace'}>
          <header className="heading row spread">
            <div className="page-title">
              <span>{study ? 'Statistics lab' : page === 'Data explorer' ? 'Reference data' : 'Exchange rates'}<i/> {standalone ? (page==='Cost of living'?'Consumer prices':'Price indices') : data.dates.length.toLocaleString('en-US')+' observations'}</span>
              <h1>{title}</h1>
            </div>
            {standalone ? <button className="control print-study" onClick={()=>window.print()}><Printer size={16}/> Print</button> : (
            <div className="row tools">
              <button
                aria-label={'Base currency: ' + base}
                className="control base"
                onClick={() => manage('base')}
              >
                <span>Base</span>
                <Flag code={base} size={19} />
                {base}
                <ChevronDown size={15} />
              </button>
              <button
                className="control date-control"
                aria-label="Choose date range"
                onClick={() => pickDates(true)}
              >
                <CalendarDays size={16} />
                {pretty(data.dates[0])} – {pretty(last(data.dates))}
                <ChevronDown size={15} />
              </button>
              <Menu
                label="Export"
                styleName="control primary export"
                button={
                  <>
                    <Download size={16} />
                    <span>Export</span>
                    <ChevronDown size={14} />
                  </>
                }
              >
                {(close) => (
                  <>
                    <button
                      onClick={() => {
                        close()
                        exportData()
                      }}
                    >
                      <FileSpreadsheet />
                      {page === 'Data explorer' ? frequency : 'Daily'} data (.csv)
                    </button>
                    <button
                      onClick={() => {
                        close()
                        exportSummary(data)
                      }}
                    >
                      <FileSpreadsheet />
                      Summary (.csv)
                    </button>
                    <button
                      onClick={() => {
                        close()
                        exportDrawdowns(data)
                      }}
                    >
                      <FileSpreadsheet />
                      Drawdowns (.csv)
                    </button>
                    <button
                      onClick={() => {
                        close()
                        setTimeout(() => window.print(), 100)
                      }}
                    >
                      <Printer />
                      Print / Save PDF
                    </button>
                  </>
                )}
              </Menu>
            </div>)}
          </header>
          {study && <Study items={items} setItems={setItems} key={page} page={page} ctx={ctx} edit={()=>manage('multi')}/>}
          {page === 'Dashboard' && (
            <Report key={resetIndex} ctx={ctx} reset={reset} edit={() => manage('multi')} quick={<QuickStudy ctx={ctx}/>}/>
          )}
          {page === 'Overview' && <Overview {...ctx} />}
          {page === 'Drawdowns' && <Drawdowns {...ctx} />}
          {page === 'Time series' && <TimeSeries {...ctx} />}
          {page === 'Annual returns' && <Annual {...ctx} />}
          {page === 'Data explorer' && (
            <Explorer
              key={codes.join() + base + range.join()}
              ctx={ctx}
              frequency={frequency}
              setFrequency={setFrequency}
              exportData={exportData}
            />
          )}
          <footer>
            {page === 'Cost of living' ? 'World Bank · Consumer price index / ECB · Reference rates' : page === 'Basket methods' ? 'Household basket · Illustrative inputs' : 'European Central Bank · Historical reference rates'}{' '}
            <button onClick={() => openGuide(true)}>Methodology</button>
          </footer>
        </div>
      </main>
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss" onClick={() => announce('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {picker === 'multi' ? (
        <CurrencyFilter
          ctx={ctx}
          apply={(selection) => applySelection(selection)}
          close={() => manage('')}
        />
      ) : (
        picker && (
          <CurrencyPicker action={picker} base={base} codes={codes} pick={pick} close={() => manage('')} />
        )
      )}
      {showDates && (
        <DatePicker range={range} min={earliest} close={() => pickDates(false)} apply={setRange} />
      )}
      {guide && <Guide close={() => openGuide(false)} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
