import { useState, type ReactNode } from 'react'
import { ArrowUpRight, Download, ListFilter, Plus, RotateCcw, Trash2, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react'
import type { Context, Page } from './Dashboard'
import { Periods } from './Dashboard'
import { Chart, type Line, type Unit } from './Chart'
import { market, pretty, pct } from './data'
import { Flag } from './ui'
import { sample, last, type Frequency } from './analysis'
import { linkSeasonality, annualFX, backtest, basket, demo, indices, living, logChanges, regression, seasonal, type Prices } from './statistics'
import cpi from '../data/cpi.json'

export const studyPages:Page[]=['Index numbers','Cost of living','Basket methods','Seasonality','Correlation']
const countries:Record<string,{id:string,name:string,prices:Prices}>=cpi.series
const countryCodes=Object.keys(countries).sort((a,b)=>countries[a].name.localeCompare(countries[b].name))
const money=(v:number)=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2}):'—'
const num=(v:number,d=2)=>Number.isFinite(v)?v.toFixed(d):'—'
const primary='#007861', violet='#7552b5', orange='#c76225'
type Row=(string|number)[]
type Metric=[string,ReactNode,ReactNode]

function csv(file:string,rows:Row[]){
  const cell=(v:number|string)=>{
    if(typeof v==='number')return Number.isFinite(v)?String(+v.toPrecision(13)):''
    const safe=/^[\s]*[=+@-]/.test(v)?"'"+v:v
    return '"'+safe.replaceAll('"','""')+'"'
  }
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download='Valuta-'+file+'.csv';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function DownloadSheet({name,rows}:{name:string;rows:Row[]}){
  return <button className="control small sheet-save" onClick={()=>csv(name,rows)}><Download size={15}/> Worksheet CSV</button>
}
function Sheet({title,children,action,sub}:{title:string;children:ReactNode;action?:ReactNode;sub?:ReactNode}){
  return <section className="sheet panel"><div className="sheet-top"><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>{action}</div>{children}</section>
}
function Facts({items}:{items:Metric[]}){
  return <dl className="facts panel">{items.map(([label,value,note])=><div key={label}><dt>{label}</dt><dd>{value}</dd><div>{note}</div></div>)}</dl>
}
function Field({label,value,options,on}:{label:string;value:string;options:string[]|[string,string][];on:(v:string)=>void}){
  return <label className="lab-field">{label}<select aria-label={label} value={value} onChange={e=>on(e.target.value)}>{options.map(o=>{
    const [v,t]=typeof o==='string'?[o,o]:o
    return <option key={v} value={v}>{t}</option>
  })}</select></label>
}
function Steps({rows}:{rows:[string,ReactNode,ReactNode][]}){
  return <div className="worked">{rows.map(([label,f,v])=><div key={label}><span>{label}</span><strong>{f}</strong><p>{v}</p></div>)}</div>
}
function Plot({dates,lines,unit='index'}:{dates:string[],lines:Line[],unit?:Unit}){
  return <div className="study-plot"><div className="study-legend">{lines.map(l=><span key={l.name}><i style={{background:l.color}}/>{l.name}</span>)}</div>
    <Chart dates={dates} lines={lines} unit={unit}/></div>
}
function Grid({headers,rows,click,marked}:{headers:string[],rows:ReactNode[][],click?:(i:number)=>void,marked?:number}){
  return <div className="ledger" tabIndex={0}><table><thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
    {rows.map((row,i)=><tr key={i} className={marked===i?'chosen':''} onClick={click?()=>click(i):undefined}>
    {row.map((cell,j)=><td key={j}>{j===0&&click?<button aria-pressed={i===marked}>{cell}</button>:cell}</td>)}</tr>)}
  </tbody></table></div>
}
function Note({children}:{children:ReactNode}){return <div className="lab-note">{children}</div>}
function chosen(ctx:Context){return ctx.data.series.find(s=>s.code===ctx.focus)!}
const wb='https://data.worldbank.org/indicator/FP.CPI.TOTL'
export function QuickStudy({ctx}:{ctx:Context}){
  const s=chosen(ctx), {dates,base}=ctx.data
  const row=last(indices(dates,s.rates,'Monthly'))
  return <div className="instrument">
    <button onClick={()=>ctx.go('Index numbers')}><strong>{ctx.focus} / {base}</strong>
    <span>Fixed base <b>{num(row.fixed)}</b></span><i/>
    <span>Link relative <b>{num(row.link)}</b></span><i/>
    <span>Chain base <b>{num(row.chain)}</b></span>
    <span className="instrument-link">Monthly worksheet <ArrowUpRight size={14}/></span></button>
    <button onClick={()=>ctx.go('Cost of living')}>Cost of living <ArrowRight size={14}/></button>
  </div>
}
export function Study({page,ctx,edit,items,setItems}:{page:Page;ctx:Context;edit:()=>void;items:typeof demo;setItems:(v:typeof demo)=>void}){
  if(page==='Cost of living') return <Living ctx={ctx}/>
  if(page==='Basket methods') return <Basket items={items} set={setItems}/>
  return <>
    <div className="study-filters">
      <div className="row wrap">
        <button className="control small" onClick={edit}><ListFilter size={16}/>Currencies</button>
        {ctx.data.series.map(s=><button key={s.code} className="fx-chip" aria-pressed={ctx.focus===s.code} onClick={()=>ctx.setFocus(s.code)}><Flag code={s.code} size={17}/>{s.code}</button>)}
      </div>
      <Periods {...ctx}/>
    </div>
    {page==='Index numbers'?<Numbers ctx={ctx}/>:page==='Seasonality'?<Season ctx={ctx}/>:<Relations ctx={ctx}/>}
  </>
}

function Numbers({ctx}:{ctx:Context}){
  const {dates,base}=ctx.data, s=chosen(ctx)
  const [freq,frequency]=useState<Frequency>('Monthly')
  const [view,setView]=useState('Fixed base')
  const [anchor,reference]=useState('')
  const [inspect,select]=useState('')
  const rows=indices(dates,s.rates,freq)
  const a=Math.max(0,rows.findIndex(r=>r.date===anchor))
  const data=a?indices(dates,s.rates,freq,a):rows
  const selected=data.findIndex(r=>r.date===inspect)
  const i=selected>=0?selected:data.length-1, row=data[i], prev=data[i-1]
  const gap=Math.max(...data.map(x=>Math.abs(x.fixed-x.chain)))
  const series=view==='Fixed base'?data.map(x=>x.fixed):view==='Chain base'?data.map(x=>x.chain):data.map(x=>x.link)
  const page=Math.floor(i/10), first=page*10
  const sampleDates=data.map(x=>x.date)
  const precise=(value:number)=>String(+value.toPrecision(9))
  return <>
    <div className="lab-controls panel">
      <Field label="Frequency" value={freq} options={['Daily','Weekly','Monthly','Quarterly','Yearly']} on={v=>{frequency(v as Frequency);reference('');select('')}}/>
      <Field label="Base date · 100" options={sampleDates} value={data[a].date} on={reference}/>
      <Field label="Inspect date" options={sampleDates} value={row.date} on={select}/>
      <DownloadSheet name={'indices-'+s.code+'-'+base} rows={[[ 'Date',base+' per '+s.code,'Fixed base','Link relative','Chain base','Period change (%)','Base date','Frequency'],...data.map(x=>[x.date,x.price,x.fixed,x.link,x.chain,x.delta,data[a].date,freq])]}/>
    </div>
    <Facts items={[
      ['Fixed-base index',num(row.fixed),pct(row.fixed-100)+' since base'],
      ['Link relative',num(row.link),prev?pct(row.delta)+' vs prior close':'First observation'],
      ['Chain-base index',num(row.chain),a>i?'Linked backward':'Linked from base'],
      ['Largest index gap',gap===0?'0.0000':gap.toExponential(2),data.length.toLocaleString()+' observations checked']
    ]}/>
    <Sheet title={s.code+' in '+base} sub={'One '+s.code+' in '+base+' · '+freq.toLowerCase()+' endpoints and the opening observation.'}
      action={<Field label="Chart measure" value={view} options={['Fixed base','Link relative','Chain base']} on={setView}/>}>
      <Plot dates={sampleDates} lines={[{name:view,color:primary,values:series},{name:'Reference · 100',color:'#97a3ad',values:data.map(()=>100),dashed:true}]}/>
      <Note>For a single series, the intermediate prices cancel when links are multiplied. The fixed and chain indices coincide at every date, apart from floating-point error. A basket with changing weights can give different results.</Note>
    </Sheet>
    <Sheet title={'Calculation for '+pretty(row.date)} sub={'P is the exchange rate, b is the base date and t is the observation. First and last periods may be partial. Only displayed values are rounded.'}>
      <Steps rows={[
        ['Fixed base',<>F<sub>t</sub> = 100 × P<sub>t</sub> / P<sub>b</sub></>, '100 × '+precise(row.price)+' / '+precise(data[a].price)+' = '+num(row.fixed,4)],
        ['Link relative',<>L<sub>t</sub> = 100 × P<sub>t</sub> / P<sub>t − 1</sub></>,prev?'100 × '+precise(row.price)+' / '+precise(prev.price)+' = '+num(row.link,4):'There is no previous price in this range.'],
        ['Chain base',i===a?<>C<sub>b</sub> = 100</>:i>a?<>C<sub>t</sub> = C<sub>t − 1</sub> × L<sub>t</sub> / 100</>:<>C<sub>t</sub> = C<sub>t + 1</sub> × 100 / L<sub>t + 1</sub></>,
        i===a?'The selected base sets the scale.':(i>a?num(prev.chain,4)+' × '+num(row.link,4)+' / 100':num(data[i+1].chain,4)+' × 100 / '+num(data[i+1].link,4))+' = '+num(row.chain,4)]
      ]}/>
      <Note><b>Base shifting.</b> Divide every old index by the old index on the new base date, then multiply by 100. Link relatives stay the same. A link of 98 means a 2% fall, even if the fixed index is above 100. <button className="text-btn" onClick={()=>ctx.go('Seasonality')}>Study seasonal link relatives</button></Note>
    </Sheet>
    <Sheet title="Index worksheet" sub="Choose a row to inspect its calculation above." action={<div className="pager">
      <button className="icon-btn" aria-label="Earlier rows" disabled={page===0} onClick={()=>select(data[first-1].date)}><ChevronLeft/></button>
      {first+1}–{Math.min(first+10,data.length)} of {data.length}
      <button className="icon-btn" aria-label="Later rows" disabled={first+10>=data.length} onClick={()=>select(data[first+10].date)}><ChevronRight/></button></div>}>
      <Grid headers={['Date',base+' per '+s.code,'Fixed base','Link relative','Chain base','Change','|F − C|']} rows={data.slice(first,first+10).map(x=>[x.date+(x.date===data[a].date?' · Base':''),precise(x.price),num(x.fixed,4),num(x.link,4),num(x.chain,4),pct(x.delta),num(Math.abs(x.fixed-x.chain),8)])} click={k=>select(data[first+k].date)} marked={i-first}/>
    </Sheet>
  </>
}

function Living({ctx}:{ctx:Context}){
  const [local,home]=useState(countries[ctx.focus]?ctx.focus:'INR')
  const [other,compare]=useState(countries[ctx.data.base]&&ctx.data.base!==local?ctx.data.base:local==='USD'?'INR':'USD')
  const [from,chooseFrom]=useState('2019')
  const [until,chooseUntil]=useState('')
  const [w0,wage0]=useState('30000'),[w1,wage1]=useState('35000')
  const [view,show]=useState('Prices')
  const h=countries[local], f=countries[other]
  const shared=Object.keys(h.prices).filter(y=>f.prices[y]>0).sort()
  const end=until&&shared.includes(until)?until:last(shared)
  const beginning=from<end&&shared.includes(from)?from:shared[0]
  const years=shared.filter(y=>y>=beginning&&y<=end)
  const means=annualFX(market,local,other)
  const valid=[w0,w1].every(w=>+w>0&&Number.isFinite(+w))
  const rows=living(h.prices,f.prices,years,valid?+w0:NaN,valid?+w1:NaN,means)
  const r=last(rows)
  const fx=Number.isFinite(r.real)
  const line=(name:string,color:string,key:keyof typeof r):Line=>({name,color,values:rows.map(z=>+z[key])})
  const list=(except:string):[string,string][]=>countryCodes.filter(k=>k!==except).map(k=>[k,countries[k].name+' · '+k])
  return <>
    <div className="lab-controls panel">
      <Field label="Home economy" options={list(other)} value={local} on={home}/>
      <button aria-label="Swap economies" className="control small" onClick={()=>{home(other);compare(local)}}>Swap</button>
      <Field label="Compare with" options={list(local)} value={other} on={compare}/>
      <Field label="Base year" value={beginning} options={shared.filter(y=>y<end)} on={chooseFrom}/>
      <Field label="End year" value={end} options={shared.filter(y=>y>beginning)} on={chooseUntil}/>
      <DownloadSheet name={'prices-'+local+'-'+other} rows={[[ 'Year',local+' CPI 2010=100',other+' CPI 2010=100',local+' rebased',other+' rebased','Home YoY (%)','Home purchasing power',other+' per '+local,'Nominal index','Real index','Required income','Base income','Current income'],...rows.map(z=>[z.year,h.prices[z.year],f.prices[z.year],z.local,z.abroad,z.yoy,z.power,means[z.year]??NaN,z.fx,z.real,z.need,valid?+w0:NaN,valid?+w1:NaN])]}/>
    </div>
    <Facts items={[
      ['Consumer price index',num(r.local),local+' · '+beginning+' = 100'],
      ['Cumulative inflation',pct(r.local-100),h.name+' · '+beginning+'–'+end],
      ['Purchasing power',num(r.power),pct(r.power-100)+' for a fixed income'],
      ['Annualised inflation',pct(100*((r.local/100)**(1/(+end-+beginning))-1)),(+end-+beginning)+' years · geometric mean']
    ]}/>
    <Sheet title="Prices and purchasing power" sub={'Annual CPI · '+shared[0]+'–'+last(shared)+' shared coverage · separate from daily FX filters'}
      action={<Field label="Plot" value={view} options={['Prices','Purchasing power','Real exchange rate']} on={show}/>}>
      {view==='Real exchange rate'&&!fx?<Note>Annual exchange rates are unavailable for this base year. Select a base year with a full year of exchange rates for both currencies, such as 2019.</Note>:
      <Plot dates={years.map(y=>y+'-01-01')} lines={view==='Prices'?[line(h.name,primary,'local'),line(f.name,violet,'abroad')]:
        view==='Purchasing power'?[line('What 100 buys in '+h.name,primary,'power'),line('Cost of the base basket',orange,'local')]:
        [line('Nominal · '+other+' per '+local,primary,'fx'),line('CPI-adjusted',violet,'real')]}/>}
      <Note><b>{h.name}</b> recorded {num(r.local-100)}% cumulative price change versus {num(r.abroad-100)}% for {f.name}. These indices compare price growth. Different household baskets prevent a direct comparison of national price levels.</Note>
    </Sheet>
    <Sheet title="What income keeps pace?" sub={'Enter the same pay interval for both years. The example incomes are editable, in '+local+'.'}>
      <div className="income">
        <label className="lab-field">{beginning} income<input type="number" min="0.01" step="any" value={w0} onChange={e=>wage0(e.target.value)}/></label>
        <label className="lab-field">{end} income<input type="number" min="0.01" step="any" value={w1} onChange={e=>wage1(e.target.value)}/></label>
        <div>Income needed<strong>{money(r.need)} {local}</strong></div>
        <div>Real wage change<strong>{valid?pct(100*(r.realWage/+w0-1)):'—'}</strong></div>
      </div>
      {valid?<Note>{money(+w1)} {local} in {end} buys what {money(r.realWage)} {local} bought in {beginning}. The nominal income change was {pct(100*(+w1/+w0-1))}.</Note>:<Note>Enter positive incomes to compare purchasing power.</Note>}
    </Sheet>
    <Sheet title="Rebasing and deflation" sub="CPI is a proxy for household price changes. A household’s own weights can differ." action={<button className="control small" onClick={()=>ctx.go('Basket methods')}>Build a basket <ArrowRight size={15}/></button>}>
      <Steps rows={[
        ['Rebased CPI',<>I<sub>t</sub> = 100 × CPI<sub>t</sub> / CPI<sub>0</sub></>,'100 × '+num(h.prices[end],4)+' / '+num(h.prices[beginning],4)+' = '+num(r.local,4)],
        ['Purchasing power',<>100 × 100 / I<sub>t</sub></>,'10,000 / '+num(r.local,4)+' = '+num(r.power,4)],
        ['Real exchange index',<>Q<sub>t</sub> = E<sub>t</sub> × I<sub>t</sub> / I*<sub>t</sub></>,fx?num(r.fx,4)+' × '+num(r.local,4)+' / '+num(r.abroad,4)+' = '+num(r.real,4):'Annual FX unavailable for the selected base.']
      ]}/>
      <Note>E is the annual mean of daily {other} per {local}, rebased to 100. I* measures {f.name} prices. A rise in Q means real appreciation of {local}. Prices use annual averages, so results differ from year-end exchange rates.</Note>
    </Sheet>
    <Sheet title="Annual worksheet" sub={'World Bank · FP.CPI.TOTL · 2010 = 100 · release '+cpi.updated} action={<a className="method-source" href={wb} target="_blank" rel="noreferrer">CPI source <ArrowUpRight size={14}/></a>}>
      <Grid headers={['Year',local+' CPI',other+' CPI',local+' index',other+' index','Home YoY','Power','Nominal FX','Real FX']}
        rows={rows.map(z=>[z.year,num(h.prices[z.year],4),num(f.prices[z.year],4),num(z.local),num(z.abroad),pct(z.yoy),num(z.power),num(z.fx),num(z.real)])}/>
      <Note>Only years shared by the two CPI series appear here. A dash indicates a missing base or observation. The World Bank series covers 29 of the dashboard’s currencies and does not supply the euro area aggregate in this snapshot.</Note>
    </Sheet>
  </>
}

function Basket({items,set}:{items:typeof demo;set:(v:typeof demo)=>void}){
  const result=basket(items)
  function update(i:number,key:keyof typeof demo[number],value:string){
    set(items.map((x,j)=>j===i?{...x,[key]:key==='name'?value:value===''?NaN:Number(value)}:x))
  }
  const labels={p0:'Base price',q0:'Base quantity',p1:'Current price',q1:'Current quantity'}
  const fields=['p0','q0','p1','q1'] as const
  return <>
    <Sheet title="Household budget" sub="Editable example in Indian rupees per month. Use a consistent unit for each item. These are illustrative prices, separate from national CPI."
      action={<button className="control small" onClick={()=>set(demo)}><RotateCcw size={15}/> Reset example</button>}>
      <div className="ledger" tabIndex={0}><table className="basket-input"><thead><tr>
        <th>Item and unit</th><th>Price p₀</th><th>Qty q₀</th><th>Price p₁</th><th>Qty q₁</th><th>Base cost</th><th>At new prices</th><th aria-label="Remove item"/>
      </tr></thead><tbody>{items.map((x,i)=><tr key={i}><td>
        <input aria-label={'Item '+(i+1)} value={x.name} maxLength={45} onChange={e=>update(i,'name',e.target.value)}/></td>
        {fields.map(k=><td key={k}><input aria-label={labels[k]+' '+(i+1)} type="number" step="any" min={k.startsWith('p')?'0.00000001':0} max={100000000}
          value={Number.isFinite(x[k])?x[k]:''} onChange={e=>update(i,k,e.target.value)}/></td>)}
        <td>{money(x.p0*x.q0)}</td><td>{money(x.p1*x.q0)}</td><td><button aria-label={'Remove '+x.name} className="icon-btn" disabled={items.length===1} onClick={()=>set(items.filter((_,k)=>k!==i))}><Trash2 size={15}/></button></td>
      </tr>)}</tbody></table></div>
      <div className="basket-actions"><button className="control small" disabled={items.length>=30} onClick={()=>set([...items,{name:'New item',p0:100,p1:100,q0:1,q1:1}])}><Plus size={15}/> Add item</button>
        <span>0 = base period · 1 = current period</span>
        {result&&<DownloadSheet name="basket-INR" rows={[['Item','p0','q0','p1','q1','p0q0','p1q0','p0q1','p1q1','Weight (%)','Relative','Contribution (pp)'],
        ...result.breakdown.map(x=>[x.name,x.p0,x.q0,x.p1,x.q1,x.baseCost,x.newCost,x.p0*x.q1,x.p1*x.q1,x.weight,x.relative,x.contribution]),
        ['Totals','','','','',result.a,result.b,result.c,result.d,100,'',result.las-100],
        ['Laspeyres',result.las],['Paasche',result.paa],['Fisher',result.fisher],['Family budget',result.family],['Fisher quantity',result.qty],['Value index',result.value]]}/>}
      </div>
    </Sheet>
    {result?<BasketResult r={result}/>:<Note>Enter a name, positive prices and non-negative quantities for each item. Each period must have positive spending, and each input must be at most 100 million.</Note>}
  </>
}
function BasketResult({r}:{r:NonNullable<ReturnType<typeof basket>>}){
  const extent=Math.max(0.001,...r.breakdown.map(x=>Math.abs(x.contribution)))
  const highest=[...r.breakdown].sort((x,y)=>Math.abs(y.contribution)-Math.abs(x.contribution))[0]
  return <>
    <Facts items={[
      ['Laspeyres',num(r.las),pct(r.las-100)+' · fixed quantities'],
      ['Paasche',num(r.paa),'Current quantities'],
      ['Fisher’s ideal',num(r.fisher),'Geometric mean'],
      ['Family budget',num(r.family),'Weighted price relatives']
    ]}/>
    <Sheet title="What drove the change?" sub={'Buying the original basket now costs INR '+money(r.b)+' instead of INR '+money(r.a)+'.'}>
      <div className="contrib">{r.breakdown.map((x,i)=><div className="contrib-line" key={i}>
        <span>{x.name}</span><div><b style={{left:(x.contribution>=0?50:50-49*Math.abs(x.contribution)/extent)+'%',width:49*Math.abs(x.contribution)/extent+'%',background:x.contribution>=0?orange:primary}}/></div>
        <strong>{x.contribution>0?'+':''}{num(x.contribution,3)} pp</strong>
      </div>)}</div>
      <Note>{r.breakdown.every(x=>x.contribution===0)?'Prices on the original basket were unchanged.':<><b>{highest.name}</b> had the largest absolute impact. </>}Each contribution is the base expenditure share times the percentage price change. Together they sum to {num(r.las-100,3)} percentage points.</Note>
      <Grid headers={['Item','p₀q₀','p₁q₀','p₀q₁','p₁q₁','Weight','Relative','Impact (pp)']} rows={[
        ...r.breakdown.map(x=>[x.name,money(x.baseCost),money(x.newCost),money(x.p0*x.q1),money(x.p1*x.q1),pct(x.weight,2,false),num(x.relative,3),num(x.contribution,3)]),
        ['Total',money(r.a),money(r.b),money(r.c),money(r.d),'100%','—',num(r.las-100,3)]]}/>
    </Sheet>
    <Sheet title="Aggregate expenditure and family budget methods">
      <Steps rows={[
        ['Laspeyres · L','100 × Σp₁q₀ / Σp₀q₀','100 × '+money(r.b)+' / '+money(r.a)+' = '+num(r.las,4)],
        ['Paasche · P','100 × Σp₁q₁ / Σp₀q₁','100 × '+money(r.d)+' / '+money(r.c)+' = '+num(r.paa,4)],
        ['Fisher · F','√(L × P)','√('+num(r.las,4)+' × '+num(r.paa,4)+') = '+num(r.fisher,4)],
        ['Family budget','Σ(w × R) / Σw','w = p₀q₀, R = 100p₁/p₀. Result = '+num(r.family,4)],
        ['Time reversal','F₀₁ × F₁₀ / 100 = 100',num(r.fisher,4)+' × '+num(r.reverse,4)+' / 100 = '+num(r.fisher*r.reverse/100,4)],
        ['Factor reversal','F price × F quantity / 100 = V',num(r.fisher,4)+' × '+num(r.qty,4)+' / 100 = '+num(r.value,4)]
      ]}/>
      <Note>Base expenditure weights make the family budget method equal to Laspeyres. Fisher’s quantity index uses the same geometric mean with prices and quantities exchanged. The value index V is 100 × Σp₁q₁ / Σp₀q₀. Try changing only a current quantity and see which results move.</Note>
    </Sheet>
  </>
}

function Season({ctx}:{ctx:Context}){
  const [mode,model]=useState('Multiplicative')
  const [trend,plot]=useState('Trend')
  const {dates,range,base}=ctx.data, s=chosen(ctx)
  const multi=mode==='Multiplicative'
  const endpoints=sample(dates,'Monthly').filter(i=>{
    const key=dates[i].slice(0,7)
    const prior=market.dates[range[0]-1]?.slice(0,7)
    const next=market.dates[range[0]+i+1]
    return !!next && next.slice(0,7)!==key && key!==prior
  })
  const stamp=endpoints.map(i=>dates[i])
  const prices=endpoints.map(i=>s.rates[i])
  const full=prices.length>=36
  if(prices.length<3)return <Sheet title="Extend the time window"><Note>Trend fitting requires three complete months. Use at least 36 for a seasonal decomposition.</Note>
    <button className="control action-extend" onClick={()=>ctx.setPeriod('5Y')}>Use five years</button></Sheet>
  const values=prices.map(v=>v/prices[0]*100)
  const fit=regression(values.map((_,i)=>i),values)
  const decomposition=seasonal(stamp,values,multi)
  const {center,factors,adjusted,irregular,groups,raw}=decomposition
  const view=full?trend:'Trend'
  const back=backtest(values)
  const months=Array.from({length:12},(_,i)=>new Date(2000,i,1).toLocaleString('en',{month:'short'}))
  const factor=(i:number)=>factors[+stamp[i].slice(5,7)-1]
  const big=full?Math.max(.00001,...factors.map(f=>Math.abs(f-(multi?100:0)))):1
  const count=stamp.length
  const linkStudy=full?linkSeasonality(stamp,values):null
  return <>
    <Facts items={[
      ['Complete months',count,stamp[0].slice(0,7)+' to '+last(stamp).slice(0,7)],
      ['Slope per month',num(fit.slope,4),'Index points'],
      ['R²',num(fit.r2,4),'In-sample linear fit'],
      ['Trend RMSE',num(fit.rmse,3),'Index points']
    ]}/>
    <Sheet title={s.code+' monthly trend in '+base} sub="Last published price in each complete month · first close = 100"
      action={full?<Field label="Series" options={['Trend','Seasonally adjusted']} value={view} on={plot}/>:undefined}>
      <Plot dates={stamp} lines={[{name:'Observed',color:primary,values},
        ...(view==='Trend'?[{name:'Least squares',color:violet,values:fit.fit,dashed:true},...(count>=13?[{name:'Centered 2 × 12 MA',values:center,color:orange}]:[])]:
        [{name:'Seasonally adjusted',color:violet,values:adjusted}])]}/>
      <Note><b>Ŷ = {num(fit.intercept,4)} {fit.slope<0?'−':'+'} {num(Math.abs(fit.slope),4)}t.</b> Month t starts at zero. The least-squares slope is Σ(t − t̄)(Y − Ȳ) / Σ(t − t̄)². R² measures in-sample fit. A high R² alone does not establish predictability. Boundary months without a confirmed close are excluded.</Note>
    </Sheet>
    {full?<Sheet title="Seasonal indices" sub="Ratio-to-moving-average or difference-from-moving-average method" action={<Field label="Model" options={['Multiplicative','Additive']} value={mode} on={model}/>}>
      <div className="season-bars">{months.map((label,k)=>{
        const value=factors[k]-(multi?100:0)
        return <div key={label}><b>{num(factors[k],2)}</b><div><i style={{height:Math.abs(value)/big*47+'%',bottom:(value>=0?50:50-47*Math.abs(value)/big)+'%',background:value>=0?primary:orange}}/></div><strong>{label}</strong><small>n={groups[k].length}</small></div>
      })}</div>
      <Note><b>{multi?'Y = T × (S / 100) × I':'Y = T + S + I'}.</b> Trend-cycle T averages adjacent 12-month moving averages. For each calendar month, average {multi?'100 × Y / T':'Y − T'} across years and normalise all 12 factors to {multi?'a mean of 100':'a mean of zero'}. The sum is {num(factors.reduce((a,v)=>a+v,0),4)}. {multi?'Divide observed values by S / 100':'Subtract S'} to remove seasonality. I is the irregular remainder. The first and last six months have no centered trend.</Note>
      <Note>The labels n count usable observations by calendar month. Small samples can make temporary shocks look seasonal. Use a longer range to check stability.</Note>
    </Sheet>:<Note>For seasonal factors use at least 36 complete months. <button className="text-btn" onClick={()=>ctx.setPeriod('5Y')}>Use five years</button></Note>}
    {linkStudy&&<LinkStudy study={linkStudy} months={months} dates={stamp} values={values} code={s.code+'-'+base}/>}
    {back.results.length>0&&<Sheet title="One-month forecast check" sub={'Expanding-window test · '+back.results.length+' held-out months · at least 12 earlier closes per fit'}>
      <Grid headers={['Method','MAE','RMSE','MAPE']} rows={[[ 'Linear trend',num(back.trend.mae,3),num(back.trend.rmse,3),pct(back.trend.mape,2,false)],['Previous close',num(back.naive.mae,3),num(back.naive.rmse,3),pct(back.naive.mape,2,false)]]}/>
      <Note>Each model predicts the next observation using only earlier months. MAE averages absolute errors. RMSE takes the square root of the mean squared error. Both use index points. MAPE measures the average absolute percentage error. Lower values indicate smaller test errors. The two-sided moving average is excluded from these forecasts.</Note>
      <details><summary>Show all held-out predictions</summary>
        <Grid headers={['Month','Observed','Trend forecast','Previous close','Trend error']} rows={back.results.map(x=>[stamp[x.i],num(x.actual,4),num(x.trend,4),num(x.naive,4),num(x.trend-x.actual,4)])}/>
      </details>
    </Sheet>}
    <Sheet title="Monthly calculations" sub="A dash indicates a missing window or an unavailable seasonal estimate."
      action={<DownloadSheet name={'decomposition-'+s.code+'-'+base} rows={[[ 'Date',base+' per '+s.code,'Observed','OLS','Centered MA','Unadjusted seasonal estimate','Seasonal factor','Adjusted','Irregular','Model','Held-out OLS','Held-out naive'],
        ...stamp.map((d,i)=>[d,prices[i],values[i],fit.fit[i],center[i],raw[i],full?factor(i):NaN,full?adjusted[i]:NaN,full?irregular[i]:NaN,mode,back.results.find(x=>x.i===i)?.trend??NaN,back.results.find(x=>x.i===i)?.naive??NaN])]}/>}>
      <Grid headers={['Date','Observed','OLS','Centered MA','Seasonal','Adjusted','Irregular']} rows={stamp.map((d,i)=>[d,num(values[i],3),num(fit.fit[i],3),num(center[i],3),full?num(factor(i),3):'—',full?num(adjusted[i],3):'—',full?num(irregular[i],4):'—'])}/>
    </Sheet>
  </>
}

function LinkStudy({study,months,dates,values,code}:{
  study:NonNullable<ReturnType<typeof linkSeasonality>>
  months:string[]
  dates:string[]
  values:number[]
  code:string
}) {
  const {groups,links,average,chain,next,drift,corrected,scale,factors}=study
  const total=factors.reduce((a,b)=>a+b,0)
  const headers=['Month','Links','Mean link','Chain relative','Correction','Corrected','Seasonal index']
  const entries=months.map((name,m)=>[name,groups[m].length,average[m],chain[m],-m*drift,corrected[m],factors[m]])
  return <Sheet title="Link relatives and chain relatives" sub="A second estimate of monthly seasonality using successive prices · January = 100 before correction"
    action={<DownloadSheet name={'seasonal-links-'+code} rows={[
      headers,...entries,['Next January before correction',next],['Drift per month',drift],
      ['Corrected mean',scale],['Seasonal total',total],['Date','Observed index','Month-to-month link'],
      ...dates.map((date,i)=>[date,values[i],links[i]])]}/>}>
    <Note>Divide each monthly close by the previous one and multiply by 100. Group the links by their ending month. January includes changes from December. The first close has no link.</Note>
    <Steps rows={[
      ['1 · Chain the monthly means','C = previous C × mean link / 100','February starts from January. 100 × '+num(average[1],4)+' / 100 = '+num(chain[1],4)+'.'],
      ['2 · Remove monthly drift','d = (next January − 100) / 12','December’s chain times January’s mean link divided by 100 gives '+num(next,4)+'. The monthly drift is '+num(drift,4)+'.'],
      ['3 · Normalise each month','S = 100 × corrected C / mean','For February, 100 × '+num(corrected[1],4)+' / '+num(scale,4)+' = '+num(factors[1],4)+'.']
    ]}/>
    <Grid headers={headers} rows={entries.map(([month,count,...values])=>[month,count,...values.map(v=>num(+v,4))])}/>
    <Note>Subtract d once for February, twice for March and eleven times for December. The next January then returns to {num(next-12*drift,2)}. <b>The twelve seasonal indices sum to {num(total,2)}.</b> Values above 100 indicate historically stronger months after this correction. This estimate applies a linear drift correction and can differ from the centered moving average method.</Note>
  </Sheet>
}

function Relations({ctx}:{ctx:Context}){
  const {series,dates,base}=ctx.data
  const [freq,frequency]=useState<Frequency>('Daily')
  const [pair,choose]=useState<string[]>([])
  const ids=sample(dates,freq)
  if(series.length<2)return <Sheet title="Add a second currency"><Note>Correlation needs two different series measured in the same base currency.</Note><button className="control action-extend" onClick={()=>ctx.manage('add')}>Add currency</button></Sheet>
  if(ids.length<4)return <Note>Choose a longer window or a higher sampling frequency for at least three returns. <button className="text-btn" onClick={()=>{frequency('Daily');ctx.setPeriod('5Y')}}>Use five years of daily data</button></Note>
  const keys=series.map(s=>s.code)
  const x=keys.indexOf(ctx.focus), y=pair[0]===ctx.focus&&keys.includes(pair[1])&&pair[1]!==ctx.focus?keys.indexOf(pair[1]):x===0?1:0
  const logs=series.map(s=>logChanges(ids.map(k=>s.rates[k])))
  const matrix=logs.map(a=>logs.map(b=>regression(a,b).r))
  const fit=regression(logs[x],logs[y])
  const a=keys[x],b=keys[y]
  const span=Math.max(.0001,...logs[x].map(Math.abs),...logs[y].map(Math.abs))*1.06
  const pos=(v:number)=>260+v/span*215, height=(v:number)=>141-v/span*109
  return <>
    <Sheet title="Return correlation" sub={'Pearson r · '+(ids.length-1).toLocaleString()+' matched log returns in '+base+' · choose an off-diagonal cell'}
      action={<Field label="Frequency" options={['Daily','Weekly','Monthly','Quarterly','Yearly']} value={freq} on={v=>frequency(v as Frequency)}/>}>
      <div className="relation">
        <div className="corr-scroll"><table className="corr-grid"><thead><tr><th>r</th>{keys.map(c=><th key={c}>{c}</th>)}</tr></thead>
          <tbody>{matrix.map((row,i)=><tr key={i}><th>{keys[i]}</th>{row.map((v,j)=><td key={j}><button
            aria-label={keys[i]+' and '+keys[j]+' '+num(v,3)} disabled={i===j} aria-pressed={i===x&&j===y}
            onClick={()=>{ctx.setFocus(keys[i]);choose([keys[i],keys[j]])}}
            style={{background:i===j?'#eff3f1':v>=0?'rgba(2,133,108,'+(.08+v*.8)+')':'rgba(210,96,54,'+(.08-Math.min(0,v)*.7)+')',color:i!==j&&v>.69?'white':'#18342f'}}>{num(v,2)}</button></td>)}</tr>)}</tbody>
        </table></div>
        <div className="scatter"><b>{b} vs {a} · log returns (%)</b>
          <svg viewBox="0 0 520 304" role="img" aria-label={b+' on the vertical axis against '+a+' on the horizontal axis'}>
            {[-1,-.5,0,.5,1].map(k=><g key={k} stroke={k?'#e1e7e4':'#90a5a0'}>
              <line x1="45" x2="475" y1={height(span*k)} y2={height(span*k)}/>
              <line x1={pos(span*k)} x2={pos(span*k)} y1="32" y2="250"/>
              <text stroke="none" textAnchor="middle" x={pos(span*k)} y="270">{num(span*k,2)}</text>
              <text stroke="none" textAnchor="end" x="41" y={height(span*k)+5}>{num(span*k,2)}</text></g>)}
            <text x="45" y="17">{b} (%)</text><text x="260" textAnchor="middle" y="300">{a} (%)</text>
            <svg x="45" y="32" width="430" height="218" viewBox="45 32 430 218">
              {logs[x].map((v,i)=><circle key={i} cx={pos(v)} cy={height(logs[y][i])} r="2.7" fill={primary} opacity=".42"><title>{dates[ids[i+1]]+' · '+a+' '+num(v,3)+'%, '+b+' '+num(logs[y][i],3)+'%'}</title></circle>)}
              {Number.isFinite(fit.slope)&&<line x1="45" x2="475" y1={height(fit.intercept-fit.slope*span)} y2={height(fit.intercept+fit.slope*span)} stroke={violet} strokeWidth="2.5"/>}
            </svg>
          </svg>
        </div>
      </div>
      <Note>Green shows positive correlation and orange shows negative correlation. The purple line fits {b} returns to {a} returns. A common reference currency can produce shared movement. Correlation does not establish causation.</Note>
    </Sheet>
    <Facts items={[
      ['Pearson r',num(fit.r,4),a+' and '+b],['Slope β',num(fit.slope,4),b+' per point of '+a],['Intercept α',num(fit.intercept,4),'Percentage points'],['R²',num(fit.r2,4),'Share of variance explained']
    ]}/>
    <Sheet title="Matched return worksheet" sub="Log return = 100 × ln[P(t) / P(t − 1)]. First and last sampling periods may be partial."
      action={<DownloadSheet name={'correlation-'+base+'-'+freq} rows={[[ 'Date',...keys],...ids.slice(1).map((id,i)=>[dates[id],...logs.map(v=>v[i])]),['Pearson r',...keys],...matrix.map((r,i)=>[keys[i],...r])]}/>}>
      <Note>Divide the covariance of the two returns by the product of their standard deviations. A constant series has no defined correlation. The table shows the last ten intervals and the worksheet includes all intervals.</Note>
      <Grid headers={['Date',...keys]} rows={ids.slice(1).map((id,i)=>[dates[id],...logs.map(v=>pct(v[i],3))]).slice(-10)}/>
    </Sheet>
  </>
}
