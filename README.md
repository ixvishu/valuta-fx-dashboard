# Valuta · Currency time series analysis

Valuta compares how the value of a currency changes against a chosen reference currency. It measures the size of a loss, how quickly it happened, and whether the previous high was regained.

## Hosted website

[Open the production dashboard](https://valuta-fx-dashboard.vercel.app/)

The Vercel project is named `valuta-fx-dashboard`. It runs the automated tests and builds the hosted application into `web/`. The deployment is independent of Git. Refreshing the local data or updating code requires another production deployment to update the public site.

To embed the dashboard in another site, place the following block where you want the report to appear. You can replace the URL with one copied after selecting the comparison and dates.

```html
<iframe
  title="Valuta currency analysis"
  src="https://valuta-fx-dashboard.vercel.app/"
  width="100%"
  height="1050"
  style="display:block;border:0"
  loading="lazy"
></iframe>
```

## Open the project

Use Node.js 24 to run the source from a fresh checkout.

```sh
npm ci
npm run dev
```

For an offline copy, run `npm run build` and open **dist/index.html** in a modern browser. The single file includes the application, fonts, flags and daily data. No server, login or API key is needed to use the generated dashboard.

Read **report/Currency-analysis.pdf** for a two-page study of the euro, British pound, Japanese yen and Indian rupee against the US dollar from 17 December 2021 to 17 December 2026.

## Use the dashboard

- **Currencies** opens a searchable multi-select for up to six currencies. Select any flag, chart legend item or ranking row to focus on it. The cards and monthly results follow that selection. **Base** sets the reference currency.
- The trend chart compares cumulative returns, drawdowns or an index that starts at 100. The four KPI cards link to detailed views.
- The donut shows how many months were positive, negative or unchanged. Choose **Gains** or **Losses** to highlight those months in the matrix. The average monthly return is the arithmetic mean across all displayed months.
- Choose a year or month in the matrix to narrow the entire dashboard to that period. Each drill includes the preceding close when available. Use **Back to previous period** to undo a drill or the circular arrow to reset all filters. A cell that already spans the whole selection opens the detailed time series.
- The hosted URL stores the page, compared currencies, focus currency, base and date window. Copy it to share a filtered view. Temporary highlights and chart display choices are local to the current view.

## Explore a question

1. Choose **Overview** from the sidebar. Use **Add currency** to search by country or currency and compare up to six at once. The menu on a currency card can replace or remove it. Change **Base** to switch the reference currency. If the new base was in the comparison, the old base takes its place.
2. Pick a date range or a year in the calendar. Use a preset for a period ending on the latest observation. Drag the two handles below the chart to narrow or extend the window. Drag the selected area to pan. The small timeline shows the first comparison currency or the single currency in the trend view.
3. Choose **Change %** to compare currencies on a common scale, or **Indexed** to start each one at 100. Pick **Exchange rate** for actual prices. Hover, tap or use the left and right arrow keys on a chart for dated readings. Compare one-month to ten-year returns in the trailing returns table. Its windows end on the last selected date.
4. Open **Time series** to examine one currency with 50- and 200-observation moving averages. Switch to rolling volatility to see when its daily movements became more variable.
5. Open **Drawdowns** to distinguish the start-to-end loss from the largest intervening decline. Select a currency to see its worst fall, days to trough and days to recovery. The chart compares all selected currencies.
6. Open **Annual returns** for a year-by-year comparison and select a currency for its monthly heatmap. The first and last periods may be partial.
7. Open **Data explorer** for the underlying dates and values. **Export** saves rates, a summary or all drawdown episodes as CSV. The data explorer uses the selected frequency for rates exports. Other views export daily rates. Printing captures the current view, including only the visible page of a paginated table.

### An example to reproduce

Keep USD as the base, select EUR, GBP, JPY and INR, then choose 5Y for the bundled snapshot. The yen lost 29.76% over the full five years. The pound lost 3.93% over that period but fell 22.77% from 13 January to 28 September 2022. Its recovery took another 1,003 calendar days. Switch to 3Y and the pound instead shows a 0.93% gain. A period return alone cannot tell you how deep or long the intermediate losses were.

## Data and scope

The [European Central Bank historical archive](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip) supplies daily euro reference rates. The bundled snapshot has 7,160 publication dates from 4 January 1999 to 17 December 2026. Some currencies begin later. The dashboard uses the overlap of the selected histories. It excludes weekends and other non-publication dates. No rate is interpolated. ISK uses the continuous series beginning in February 2018. These are indicative, nominal historical rates. They do not include inflation, interest, fees or bid-ask spreads. Domestic purchasing power is estimated separately from annual CPI. Exchange rates alone do not identify inflation. The forecast check evaluates past predictions only.

The data file stores local units per euro. EUR is fixed at one. The app uses the following calculations.

| Measure | Calculation |
| --- | --- |
| Reference value of one local unit | Units of the base per euro divided by local units per euro |
| Change or depreciation | 100 × (current value / starting value − 1). A negative result means depreciation against the base. |
| Index | 100 × current value / starting value |
| Annualized return | 100 × ((ending value / starting value)^(365.2425 / elapsed days) − 1). Shown for at least 365 calendar days. |
| Annualized volatility | 100 × sample standard deviation of daily log returns × √252. Requires at least two returns. |
| Drawdown | 100 × (current value / running peak − 1), calculated from the beginning of the chosen range |
| Maximum drawdown | Most negative daily drawdown. When a peak repeats, the most recent peak starts the episode. |
| Recovery | First date after the trough when the old peak is equaled or exceeded. Blank CSV recovery dates mean no observed recovery. |
| Period returns | Change from the last observation of the preceding period, or from the first selected rate for the initial period |
| Moving averages and rolling volatility | Trailing trading observations or daily returns, respectively, including available history before the selected window |

Custom start and end dates move inward to available observations. A selected calendar year starts on its first available trading date. Year-to-date starts from the previous year’s last close. Weekly periods run Monday to Sunday. Aggregated series retain the initial baseline plus the final observation of each period. Summary metrics always use the daily series. Dense charts may thin plotted points, and the automatic interval changes with range length. Select Daily or inspect the full CSV for individual observations.

## Statistics lab

The opening view compares INR, EUR, GBP and JPY in USD over five years. Select a different date range, reference currency or list of up to six currencies. The index, seasonal and correlation worksheets follow those filters. Annual CPI and the household example have independent controls.

1. [Index numbers](https://valuta-fx-dashboard.vercel.app/#page=Index+numbers) shows prices, fixed-base indices, link relatives and chain-base indices. Try changing the base date to an intermediate observation. The direct and chained values move together. Links do not change. For one series, multiplying consecutive price ratios cancels the intermediate prices. The first link has no denominator and is omitted. Calculations use unrounded ratios, including backward division before the selected base.
2. [Cost of living](https://valuta-fx-dashboard.vercel.app/#page=Cost+of+living) uses the [World Bank WDI consumer price index](https://data.worldbank.org/indicator/FP.CPI.TOTL), annual FP.CPI.TOTL, source IMF International Financial Statistics. The 16 December 2026 release covers 29 economies from 1999 through 2025, with US data ending in 2024. No euro area aggregate was available in this response. The display takes the intersection of the two CPI histories. Rebased CPI measures price growth within an economy. It cannot rank absolute costs across countries. A value of 125 implies 80% of the original purchasing power for fixed nominal income. The real exchange rate index uses annual mean daily foreign units per home unit multiplied by the home-to-foreign CPI ratio, with all three series rebased to the same year. We drop the latest FX calendar year and any year with incomplete quote coverage.
3. [Basket methods](https://valuta-fx-dashboard.vercel.app/#page=Basket+methods) is an editable classroom example in INR. Change one price and inspect its contribution in percentage points. Set current quantities equal to the base quantities to make Laspeyres, Paasche and Fisher coincide. Expenditure weights recover Laspeyres by the family budget method. The time and factor reversal checks use Fisher indices scaled to 100.
4. [Seasonality](https://valuta-fx-dashboard.vercel.app/#page=Seasonality) fits ordinary least squares to complete monthly closing indices. Centering adjacent 12-month means costs six observations at either end. For a 36-month minimum window this leaves at least two observations per calendar month. Multiplicative monthly factors average 100. Additive factors sum to zero. The link-relative method groups successive monthly ratios by destination month, chains monthly means from January, subtracts one twelfth of the annual drift per step and normalises the twelve corrected values to a mean of 100. The forecast comparison uses the most recent 12 eligible monthly outcomes and an expanding training window starting with at least 12 earlier closes. No centered estimates enter the forecasts.
5. [Correlation](https://valuta-fx-dashboard.vercel.app/#page=Correlation) computes Pearson correlation of paired log changes. Choose any off-diagonal cell to regress the column currency on the row currency with an intercept. A common reference currency may influence the result. Flat series give undefined correlations.

The worksheet CSV buttons export the data behind each study. The standard FX export menu continues to provide the underlying exchange-rate files. The chart images, dates and findings in the original case study describe the fixed historical window.

Run `npm run refresh:cpi` separately to regenerate the annual price snapshot. Review available years and economies before publishing. CPI is stored locally at eight decimal places, with no browser calls to third-party data services.

## Development

Use Node.js 24 and npm. The Python 3 refresh script uses only the standard library.

```sh
npm ci
npm test
npm run dev
npm run build
```

Run `npm run build:web` for the hosted version. Serve `web/` from the domain root. The hosted build splits the data into separate cacheable modules. The included vercel.json sets the build command and output directory for a source-based Vercel deployment. You can also deploy the contents of web/ as a prebuilt static site. The offline version remains in dist/index.html.

Run `npm run refresh` to download and validate a new ECB archive, then `npm test` and `npm run build` to update the standalone file. For an existing archive use `python3 scripts/refresh.py /path/to/eurofxref-hist.zip`. The script checks the publication dates, active currency columns and quote validity before replacing the CSV. The example report uses a fixed historical period. Run `npm run report` to rebuild its HTML, then print it to A4 PDF from the browser with background graphics enabled and browser headers disabled.

| File | Purpose |
| --- | --- |
| data/rates.csv | Daily ECB quotes and publication dates |
| src/Studies.tsx and src/statistics.ts | Interactive statistics, price indices, decomposition and regression |
| data/cpi.json and scripts/cpi.mjs | World Bank annual CPI snapshot and refresh |
| src/analysis.ts | Pure analytical functions, shared by the report and app |
| src/Chart.tsx | SVG plots, point inspection and draggable date window |
| src/Report.tsx and src/report.ts | Interactive dashboard, filter controls and monthly statistics |
| src/Dashboard.tsx | Detailed analysis views |
| src/export.ts | CSV exports |
| scripts/refresh.py | Reproducible source data preparation |
| scripts/report.mjs | Fixed five-year case study |
| tests/analysis.test.mjs and tests/statistics.test.mjs | Formula and dataset checks |
| THIRD-PARTY.txt | Dependency notices and licenses |
