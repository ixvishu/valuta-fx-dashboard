import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {linkSeasonality,indices,annualFX,basket,demo,living,seasonal,backtest,regression,logChanges} from '../src/statistics.ts'
import {parseData} from '../src/analysis.ts'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
const dates=['2021-01-01','2021-02-01','2021-03-01']
test('link, fixed and chain relatives with a mid-series anchor',()=>{
  const p=indices(dates,[80,100,90],'Monthly',1)
  assert.ok(Number.isNaN(p[0].link))
  assert.deepEqual(p.map(x=>x.chain),[80,100,90])
  assert.deepEqual(p.map(x=>x.fixed),[80,100,90])
  close(p[1].link,125)
  close(p[2].delta,-10)
})
test('every ECB series telescopes before and after rebasing',()=>{
  const m=parseData(readFileSync('data/rates.csv','utf8'))
  for(const code of Object.keys(m.rates)){
    const i=m.starts[code],d=m.dates.slice(i),p=d.map((_,k)=>m.rates.USD[k+i]/m.rates[code][k+i])
    const x=indices(d,p,'Daily',Math.floor(d.length/2))
    assert.ok(x.every(r=>Number.isFinite(r.fixed)&&Math.abs(r.fixed-r.chain)<1e-7))
  }
  const means=annualFX(m,'INR','USD')
  assert.ok(!means['2008']&&means['2009']>0&&!means['2026'])
})
test('family budget, time reversal, factor reversal and contributions',()=>{
  const r=basket(demo)
  close(r.family,r.las)
  close(r.fisher*r.reverse,10000)
  close(r.qty*r.fisher/100,r.value)
  close(r.breakdown.reduce((a,b)=>a+b.contribution,0),r.las-100)
  const q=basket(demo.map((x,i)=>i?x:{...x,q1:3}))
  close(q.las,r.las)
  assert.notEqual(q.paa,r.paa)
  assert.equal(basket([{...demo[0],p0:0}]),null)
  assert.equal(basket([{...demo[0],q1:0}]),null)
})
test('a doubling of prices halves purchasing power and deflates wages',()=>{
  const r=living({2020:55,2021:110},{2020:80,2021:100},['2020','2021'],200,300,{2020:1,2021:1.1})[1]
  close(r.yoy,100);close(r.power,50);close(r.need,400);close(r.realWage,150);close(r.real,176)
})
test('CPI observations have positive levels, match rebasing and include no substitute for EMU',()=>{
  const {series}=JSON.parse(readFileSync('data/cpi.json','utf8'))
  assert.ok(series.INR && series.USD && Object.keys(series).length>=25)
  for(const {prices} of Object.values(series)){
    assert.ok(Object.values(prices).every(v=>v>0))
    assert.ok(Math.abs(prices[2010]-100)<0.01)
  }
})
test('centred trend and normalised additive and multiplicative seasonality',()=>{
  const t=Array.from({length:60},(_,i)=>new Date(Date.UTC(2020,i,1)).toISOString().slice(0,10))
  const observed=t.map((_,i)=>100+(i%12)-5.5)
  for(const multi of [true,false]){
    const x=seasonal(t,observed,multi)
    close(x.factors.reduce((s,v)=>s+v),multi?1200:0)
    assert.ok(x.adjusted.every(v=>Math.abs(v-100)<1e-8))
    assert.equal(x.center.filter(isFinite).length,48)
  }
})
test('OLS, log returns, flat prices and forecast isolation',()=>{
  const X=Array.from({length:31},(_,i)=>3+2*i)
  const fit=regression(X,X.map(x=>6-2*x))
  close(fit.slope,-2);close(fit.intercept,6);close(fit.r,-1)
  assert.ok(Number.isNaN(regression([1,1],[2,3]).r))
  close(logChanges([1,Math.E])[0],100)
  close(backtest(X).trend.mae,0)
  const changed=X.slice();changed[30]=800
  close(backtest(changed).results.at(-1).trend,X[30])
})

test('link relatives use December–January changes and remove a full cycle of drift',()=>{
  const d=Array.from({length:48},(_,i)=>new Date(Date.UTC(2020,i+5,1)).toISOString().slice(0,10))
  const p=d.map(day=>100+Number(day.slice(5,7))-6.5)
  const z=linkSeasonality(d,p)
  assert.equal(z.groups[5].length,3)
  close(z.average[0],100*94.5/105.5)
  close(z.next,100)
  z.factors.forEach((v,i)=>close(v,94.5+i))
  const trend=linkSeasonality(d,d.map((_,i)=>100*(1.01**i)))
  close(trend.next,100*1.01**12)
  close(trend.next-12*trend.drift,100)
  close(trend.factors.reduce((a,b)=>a+b,0),1200)
  assert.equal(linkSeasonality(d.slice(1),p),null)
  assert.equal(linkSeasonality(d.filter((_,i)=>i!==4),p.slice(1)),null)
})
