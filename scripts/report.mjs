// Reproduce the fixed historical case study using the dashboard's calculations.
import { readFileSync, writeFileSync } from 'node:fs'
import { analyze, change, day, last, parseData, sample } from '../src/analysis.ts'

const market = parseData(readFileSync('data/rates.csv', 'utf8'))
const start = market.dates.indexOf('2021-12-17'),
  end = market.dates.indexOf('2026-12-17')
if (start < 0 || end < 0) throw new Error('The case study requires the original date range.')
const { dates, series } = analyze(market, 'USD', ['EUR', 'GBP', 'JPY', 'INR'], [start, end])
const colors = ['#04835d', '#7953ce', '#d16b0b', '#2075b8']
const names = ['Euro', 'British pound', 'Japanese yen', 'Indian rupee']
const font = readFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
).toString('base64')
const pct = (n, sign = true) => (n < 0 ? '−' : sign ? '+' : '') + Math.abs(n).toFixed(2) + '%'
const date = (index) =>
  new Date(dates[index]).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
const days = (a, b) => (day(dates[b]) - day(dates[a])).toLocaleString('en-US')
const label = (s, i) => `<span class="symbol" style="background:${colors[i]}"></span>${s.code}`
const annual = sample(dates, 'Yearly')
const [eur, gbp, jpy, inr] = series
const fall = gbp.episodes[0]
const begin3 = dates.indexOf('2023-12-18')
const endingValue = (line) => (100 + line.net).toFixed(2)
function chart() {
  const x = (d) => 36 + ((day(d) - day(dates[0])) / (day(last(dates)) - day(dates[0]))) * 563
  const y = (v) => 9 + (110 - v) * 5.05
  const points = sample(dates, 'Weekly')
  const paths = series
    .map((s, i) => {
      const d = points
        .map((j, k) => (k ? 'L' : 'M') + x(dates[j]).toFixed(2) + ' ' + y(100 + s.changes[j]).toFixed(2))
        .join('')
      const labelY = y(100 + s.net) + (i === 0 ? 8 : i === 1 ? -4 : 4)
      return `<path d="${d}" fill="none" stroke="${colors[i]}" stroke-linejoin="round" stroke-width="1.8"/>
    <circle r="3" cx="599" cy="${y(100 + s.net)}" fill="${colors[i]}"/>
    <text x="612" y="${labelY}" style="fill:${colors[i]};font-weight:700">${endingValue(s)}</text>`
    })
    .join('')
  return `<svg viewBox="0 0 656 244" width="100%">
    ${[110, 100, 90, 80, 70].map((v) => `<text x="0" y="${y(v) + 4}">${v}</text><path d="M36 ${y(v)}H599" stroke="${v === 100 ? '#79968b' : '#d1dfda'}" stroke-dasharray="4 3"/>`).join('')}
    ${[2022, 2023, 2024, 2025, 2026].map((year) => `<text y="237" x="${x(year + '-01-01')}" text-anchor="middle">${year}</text>`).join('')}
    ${paths}
  </svg>`
}
const header = (topic) =>
  `<header><b>Valuta</b><span>Currency analysis &nbsp; / &nbsp; ${topic}</span><time>17 Dec 2021 – 17 Dec 2026</time></header>`
const footer = (page) =>
  `<footer><span>Source &nbsp; <a href="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip">European Central Bank</a> · Euro reference rates · Valuta calculations</span><b>0${page} / 02</b></footer>`
const report = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Five years of currency movements against the US dollar</title>
<style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}
*{box-sizing:border-box}
@page{size:A4;margin:0}
body{margin:0;background:#e8efed;color:#17372e;font:14px/1.45 Inter,Arial;font-variant-numeric:tabular-nums}
article{width:210mm;height:297mm;padding:10mm 16mm;margin:0 auto;background:white;position:relative;break-after:page}
article:last-child{break-after:auto}
header,footer{display:flex;align-items:center;gap:17px;color:#647d74;font-size:12px}
header{border-bottom:1px solid #c9ddd6;padding-bottom:12px;margin-bottom:17px}
header b{font-size:22px;letter-spacing:-1px;color:#067553}
time{margin-left:auto}
h1,h2,p{margin:0}
h1{font-size:32px;letter-spacing:-1.4px;line-height:1.17;font-weight:680;margin-bottom:13px}
h2{font-size:19px;letter-spacing:-.55px;line-height:1.3;margin:19px 0 7px}
p{color:#354f46}
.lead{font-size:14px;line-height:1.5}
.legend{display:flex;gap:25px;font-size:12px;font-weight:600;margin:15px 0 13px}
.symbol{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px}
svg{display:block}
svg text{fill:#556e65;font-size:11.5px}
table{font-size:13px;text-align:right;width:100%;border-spacing:0}
td,th{padding:6px 8px;border-bottom:1px solid #e1ebe7}
td:first-child,th:first-child{text-align:left;font-weight:610}
th{font-size:12px;background:#edf5f2;font-weight:570;color:#33574b}
.note{font-size:12px;color:#61786f;margin-top:10px}
.box{background:#eaf7f2;padding:12px 16px;margin-top:16px;border-left:3px solid #08a375}
.box h2{margin:0 0 5px;font-size:16px}
.box p{font-size:13.5px}
footer{position:absolute;bottom:9mm;left:16mm;right:16mm;padding-top:10px;border-top:1px solid #c9ddd6;justify-content:space-between;font-size:11px}
a{color:inherit}
.calendar{border-spacing:3px}
.calendar td,.calendar th{border:none;border-radius:4px}
.details{font-size:12px}
.details td,.details th{padding:7px 6px}
@media print{*{print-color-adjust:exact}}
</style>
<article>${header('Performance')}
<h1>Five years against the US dollar</h1>
<p class="lead">All four currencies lost value against the dollar. The yen fell the most at ${pct(-jpy.net, false)}. The British pound lost ${pct(-gbp.net, false)}, despite a drop of more than 20% from its early 2022 peak.</p>
<h2>What happened to $100 of each currency?</h2>
<p>Each line tracks the USD value of a fixed amount of foreign currency worth $100 on the first day. A value of 80 represents a 20% loss.</p>
<div class="legend">${series.map((s, i) => `<span>${label(s, i)} · ${names[i]}</span>`).join('')}</div>
${chart()}
<p class="note">Weekly closing observations. The final labels show the ending value in dollars, excluding interest and fees.</p>
<h2>Performance and risk</h2>
<table><tr><th>Currency</th><th>5-year return</th><th>Annualized return</th><th>Volatility</th><th>Max drawdown</th></tr>
${series.map((s, i) => `<tr><td>${label(s, i)}</td><td>${pct(s.net)}</td><td>${pct(s.annual)}</td><td>${pct(s.vol, false)}</td><td>${pct(s.maxDrawdown)}</td></tr>`).join('')}</table>
<p class="note">Based on ${dates.length.toLocaleString('en-US')} daily observations. The annualized return compounds the start-to-end change. Annualized volatility uses the sample standard deviation of daily log returns multiplied by √252.</p>
<div class="box"><h2>Changing the start date changes the conclusion</h2>
<p>From 18 December 2023 to the same end date, the pound gained ${pct(change(gbp.rates[begin3], last(gbp.rates)), false)} against the dollar. Its three-year gain and five-year loss are both correct. The shorter window excludes the sharp fall in 2022.</p></div>
${footer(1)}</article>
<article>${header('Declines and recoveries')}
<h1>How long did the losses last?</h1>
<p class="lead">The euro and pound bottomed on 28 September 2022 and recovered in 2025. The yen and rupee remained below their earlier peaks at the end of the study.</p>
<h2>Returns by calendar year</h2>
<table class="calendar"><tr><th>Year</th>${series.map((s, i) => `<th>${label(s, i)}</th>`).join('')}</tr>
${annual
  .slice(2)
  .map(
    (b, i) =>
      `<tr><td>${dates[b].slice(0, 4)}${b === dates.length - 1 ? ' YTD' : ''}</td>${series
        .map((s) => {
          const v = change(s.rates[annual[i + 1]], s.rates[b])
          return `<td style="background:rgba(${v >= 0 ? '11,170,123' : '226,104,95'},${0.045 + Math.abs(v) * 0.017})">${pct(v)}</td>`
        })
        .join('')}</tr>`,
  )
  .join('')}</table>
<p class="note">Each year starts from the previous year’s final published rate. The 2026 row ends on 17 December. The five-year results also include the last two weeks of 2021. Returns compound over time.</p>
<h2>Deepest peak-to-trough fall for each currency</h2>
<p>A drawdown is the loss from the previous high. A recovery means the rate regained that high.</p>
<table class="details" style="margin-top:14px"><tr><th>Currency</th><th>Peak</th><th>Trough</th><th>Loss</th><th>Days to low</th><th>Recovered</th></tr>
${series
  .map((s, i) => {
    const { peak, trough, depth, recovery } = s.episodes[0]
    return `<tr><td>${label(s, i)}</td><td>${date(peak)}</td><td>${date(trough)}</td><td>${pct(depth)}</td><td>${days(peak, trough)}</td><td>${recovery === null ? 'Still below' : date(recovery)}</td></tr>`
  })
  .join('')}</table>
<p class="note">Durations use calendar days. Peaks are relative to the selected start date. “Still below” means the currency had yet to regain that peak by 17 December 2026.</p>
<div class="box"><h2>The pound’s recovery took nearly four times as long as its fall</h2>
<p>GBP fell ${pct(-fall.depth, false)} in ${days(fall.peak, fall.trough)} days, then needed ${days(fall.trough, fall.recovery)} days to recover. It had to rise ${pct(change(gbp.rates[fall.trough], gbp.rates[fall.peak]), false)} from its low to offset the loss because the rebound started from a smaller value.</p></div>
<h2>What the numbers measure</h2>
<p>For each currency, divide the ECB’s dollars per euro by the local units per euro. This gives the dollar value of one local unit. These nominal returns exclude inflation, interest and trading costs.</p>
${footer(2)}</article></html>`
writeFileSync('report/Case-study.html', report)
