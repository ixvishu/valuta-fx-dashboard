// Refresh annual consumer price levels independently of the ECB FX snapshot.
import { writeFileSync } from 'node:fs'
const economies = {"EUR":"EMU","USD":"USA","GBP":"GBR","JPY":"JPN","CHF":"CHE","INR":"IND","AUD":"AUS","BRL":"BRA","CAD":"CAN","CNY":"CHN","CZK":"CZE","DKK":"DNK","HKD":"HKG","HUF":"HUN","IDR":"IDN","ILS":"ISR","ISK":"ISL","KRW":"KOR","MXN":"MEX","MYR":"MYS","NOK":"NOR","NZD":"NZL","PHP":"PHL","PLN":"POL","RON":"ROU","SEK":"SWE","SGD":"SGP","THB":"THA","TRY":"TUR","ZAR":"ZAF"}
const url = 'https://api.worldbank.org/v2/country/' + Object.values(economies).join(';') +
  '/indicator/FP.CPI.TOTL?date=1999:2025&format=json&per_page=1500'
const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
if (!response.ok) throw Error('World Bank HTTP ' + response.status)
const [meta, rows] = await response.json()
if (!Array.isArray(rows) || meta.pages !== 1) throw Error('Incomplete CPI response')
const series = {}
for (const [code, id] of Object.entries(economies)) {
  const points = rows.filter(r => r.countryiso3code === id && r.indicator.id === 'FP.CPI.TOTL' &&
    r.value > 0 && Number.isFinite(r.value) && /^\d{4}$/.test(r.date))
  if (!points.length) { console.warn('No CPI records for', id); continue }
  series[code] = { id, name: points[0].country.value, prices: Object.fromEntries(
    points.map(r=>[r.date, +r.value.toFixed(8)])) }
  console.log(code, points.length, 'annual observations')
}
if (Object.keys(series).length < 25 || !series.INR || !series.USD) throw Error('Incomplete CPI coverage')
console.log('CPI release', meta.lastupdated)
writeFileSync('data/cpi.json', JSON.stringify({updated:meta.lastupdated, series},null,2)+'\n')
