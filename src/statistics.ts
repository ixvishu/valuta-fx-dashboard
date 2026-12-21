// All indices are expressed on a scale of 100. Never chain rounded display values.
import { sample, type Frequency, type Market } from './analysis.ts'

export function indices(dates: string[], rates: number[], freq: Frequency, anchor=0) {
  const ids = sample(dates, freq)
  if (!ids.length || anchor < 0 || anchor >= ids.length) throw Error('Invalid base observation')
  const links = ids.map((k,i)=> i ? 100 * rates[k] / rates[ids[i-1]] : NaN)
  const chained: number[] = []
  chained[anchor] = 100
  for (let i=anchor+1;i<ids.length;i++) chained[i]=chained[i-1]*links[i]/100
  for (let i=anchor-1;i>=0;i--) chained[i]=chained[i+1]*100/links[i+1]
  return ids.map((k,i)=>({
    date:dates[k], price:rates[k], link:links[i], fixed:100*rates[k]/rates[ids[anchor]],
    chain:chained[i], delta:links[i]-100,
  }))
}

type Item = {name:string; p0:number; p1:number; q0:number; q1:number}
export const demo:Item[]=[
  {name:'Rent · month',p0:9000,p1:10100,q0:1,q1:1},
  {name:'Rice · kg',p0:48,p1:58,q0:12,q1:10},
  {name:'Milk · litre',p0:52,p1:60,q0:24,q1:20},
  {name:'Bus · trip',p0:25,p1:30,q0:40,q1:34},
  {name:'Power · kWh',p0:7,p1:8,q0:140,q1:125},
  {name:'Fruit · kg',p0:120,p1:108,q0:8,q1:10},
]
export function basket(items:Item[]) {
  if (!items.length || items.some(r=>![r.p0,r.p1,r.q0,r.q1].every(v=>Number.isFinite(v)&&v>=0&&v<=1e8)
    || !r.p0 || !r.p1 || !r.name.trim())) return null
  const sum=(fn:(r:Item)=>number)=>items.reduce((v,r)=>v+fn(r),0)
  const a=sum(r=>r.p0*r.q0), b=sum(r=>r.p1*r.q0), c=sum(r=>r.p0*r.q1), d=sum(r=>r.p1*r.q1)
  if (![a,b,c,d].every(x=>x>0 && isFinite(x))) return null
  const las=100*b/a, paa=100*d/c, fisher=Math.sqrt(las*paa), qty=100*Math.sqrt((c/a)*(d/b))
  const breakdown=items.map(r=>({...r,baseCost:r.p0*r.q0,newCost:r.p1*r.q0,weight:100*r.p0*r.q0/a,
    relative:100*r.p1/r.p0,contribution:100*(r.p1-r.p0)*r.q0/a}))
  return {a,b,c,d,las,paa,fisher,qty,breakdown, value:100*d/a, reverse:100*Math.sqrt(a*c/(b*d)),
    family:breakdown.reduce((s,x)=>s+x.weight*x.relative/100,0)}
}

export type Prices = Record<string,number>
export function living(home: Prices, foreign: Prices, years: string[], income:number, current:number, means:Prices) {
  const start=years[0]
  return years.map((year,i)=>{
    const local=home[year]/home[start]*100, abroad=foreign[year]/foreign[start]*100
    const fx=100*means[year]/means[start]
    return {year, local, abroad, fx, real:fx*local/abroad,
      yoy:home[String(+year-1)] && i ? 100*(home[year]/home[String(+year-1)]-1):NaN,
      power:10000/local, need:income*local/100, realWage:current*100/local}
  })
}
// Annual mean of daily crosses, with no partial calendar years.
export function annualFX(m:Market, home:string, foreign:string):Prices {
  const annual:Record<string,number[]>={}
  for (let i=0;i<m.dates.length;i++) {
    const year=m.dates[i].slice(0,4)
    ;(annual[year]??=[]).push(m.rates[foreign][i]/m.rates[home][i])
  }
  return Object.fromEntries(Object.entries(annual).filter(([year,v])=>v.every(Number.isFinite) &&
    v.length>=240 && +year<+m.dates.at(-1)!.slice(0,4))
    .map(([year,v])=>[year,mean(v)]))
}

const mean=(v:number[])=>v.reduce((x,y)=>x+y,0)/v.length
export function regression(x:number[],y:number[]){
  const mx=mean(x), my=mean(y)
  let xx=0,yy=0,xy=0
  x.forEach((n,i)=>{xx+=(n-mx)**2; yy+=(y[i]-my)**2; xy+=(n-mx)*(y[i]-my)})
  const slope=xx?xy/xx:NaN, intercept=my-slope*mx
  const r=xx&&yy?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):NaN
  const fit=x.map(n=>intercept+slope*n)
  const errors=y.map((v,i)=>v-fit[i])
  return {slope,intercept,r,r2:r*r,fit,rmse:Math.sqrt(mean(errors.map(e=>e*e))),mae:mean(errors.map(Math.abs))}
}
export function logChanges(x:number[]){return x.slice(1).map((v,i)=>100*Math.log(v/x[i]))}

// Pair the two adjacent even-order moving averages to put the trend on a month.
export function seasonal(dates:string[],values:number[],multi:boolean){
  const m=dates.map(d=>Number(d.slice(5,7))-1)
  const center=values.map((_,i)=>i<6||i+6>=values.length?NaN:
    (mean(values.slice(i-6,i+6))+mean(values.slice(i-5,i+7)))/2)
  const raw=values.map((v,i)=>multi?100*v/center[i]:v-center[i])
  const groups=Array.from({length:12},(_,k)=>raw.filter((n,i)=>m[i]===k&&Number.isFinite(n)))
  const avgs=groups.map(mean), avg=mean(avgs)
  const factors=avgs.map(n=>multi?n*100/avg:n-avg)
  const adjusted=values.map((v,i)=>multi?v*100/factors[m[i]]:v-factors[m[i]])
  const irregular=adjusted.map((v,i)=>multi?v/center[i]:v-center[i])
  return {center,raw,groups,factors,adjusted,irregular}
}

// Expanding-window backtest. Each target month is excluded from its fit.
export function backtest(values:number[]) {
  const results:{i:number;actual:number;trend:number;naive:number}[]=[]
  for(let i=Math.max(12,values.length-12);i<values.length;i++){
    const train=values.slice(0,i)
    const fit=regression(train.map((_,j)=>j),train)
    results.push({i,actual:values[i],trend:fit.intercept+fit.slope*i,naive:values[i-1]})
  }
  function score(key:'trend'|'naive'){
    const errors=results.map(r=>r[key]-r.actual)
    return {mae:mean(errors.map(Math.abs)),rmse:Math.sqrt(mean(errors.map(e=>e*e))),
      mape:100*mean(errors.map((e,i)=>Math.abs(e/results[i].actual)))}
  }
  return {results,trend:score('trend'),naive:score('naive')}
}

// Classical link-relative method with January as the origin.
// Group each link by the month it ends in, including December to January.
export function linkSeasonality(dates:string[], values:number[]) {
  if (dates.length !== values.length || values.length < 13 || values.some(x=>!(x>0 && isFinite(x)))) return null
  const groups = Array.from({length:12},()=>[] as number[])
  const links = [NaN]
  for (let i=1;i<values.length;i++) {
    const month=Number(dates[i].slice(5,7))-1
    const previous=Number(dates[i-1].slice(0,4))*12 + Number(dates[i-1].slice(5,7))
    if (month<0 || month>11 || Number(dates[i].slice(0,4))*12+month !== previous) return null
    links.push(100*values[i]/values[i-1])
    groups[month].push(links[i])
  }
  const average=groups.map(mean)
  const chain=[100]
  for (let m=1;m<12;m++) chain.push(chain[m-1]*average[m]/100)
  const next=chain[11]*average[0]/100
  const drift=(next-100)/12
  const corrected=chain.map((v,m)=>v-m*drift)
  const scale=mean(corrected)
  if (!corrected.every(v=>v>0 && Number.isFinite(v))) return null
  return {links,groups,average,chain,next,drift,corrected,scale,factors:corrected.map(v=>100*v/scale)}
}
