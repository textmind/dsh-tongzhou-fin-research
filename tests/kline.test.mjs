import assert from 'node:assert/strict'
import test from 'node:test'
import { createEvidenceStore, extract, seriesTool, validate } from '../dsh/plugin/charts/evidence.js'
import { render } from '../dsh/plugin/charts/kline.js'
import { apply } from '../dsh/plugin/index.js'

function sample(n = 60) {
  const points = Array.from({length:n}, (_,i) => ({
    time:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),
    low:98, high:102, open:100, close:99+i%3, volume:i===0 ? null : i*1200
  }))
  return {
    schema_version:'chart-evidence/1', chart_type:'candlestick_volume',
    subject:{market:'a_stock',ticker:'600519.SH'}, points,
    evidence_window:{granularity:'daily', start:points[0].time, end:points.at(-1).time},
    quality:{adjustment:'none',status:'partial',valid_rows:n,latest_bar_status:'partial'},
    overlays:[5,20,60].filter(w=>w<=n).map(window=>({window,
      points:points.slice(window-1).map(p=>({time:p.time,value:100}))})),
    unit:{price:'CNY',volume:'shares'}
  }
}

for (const n of [2,20,60,120,250,500]) test('renders '+n+' bars with aligned averages',()=>{
  const data=sample(n)
  const svg=render(data)
  assert.equal(svg.match(/data-day=/g).length,n)
  for (const {window,points} of data.overlays) {
    assert.ok(svg.includes('MA'+window+' '))
    if (points.length===1) assert.match(svg, /<circle/)
    else assert.equal(svg.split('data-ma="'+window+'" points="')[1].split('"')[0].split(' ').length,points.length)
  }
  assert.match(svg,/未收盘/)
  assert.match(svg,/缺量日期留空/)
  assert.match(svg,/未复权/)
  assert.doesNotMatch(svg,/NaN|Infinity|<script|href=|foreignObject/)
})

test('flat prices, absent volume, hostile strings and bad OHLC',()=>{
  const data=sample(20)
  data.points.forEach(p=>Object.assign(p,{open:100,close:100,high:100,low:100,volume:null}))
  assert.match(render(data),/未返回成交量/)
  assert.doesNotMatch(render(data),/NaN|Infinity/)
  for (const change of [
    d=>d.subject.ticker='<script>',d=>d.points[0].high=99,d=>d.points[0].low=NaN,
    d=>d.points[0].time=d.points[1].time,d=>d.points[1].volume=-1,
    d=>d.overlays[0].points.shift(),d=>d.quality.adjustment='forward',
    d=>d.evidence_window.granularity='minute',d=>d.points[1].time='2023-02-31'
  ]) {
    const copy=structuredClone(data)
    change(copy)
    assert.throws(()=>validate(copy))
  }
  for(const n of [1,501]) assert.throws(()=>validate(sample(n)))
})

test('same turn and same agent only, matching market and symbol, no stale data after errors',()=>{
  let turn=1
  const store=createEvidenceStore(()=>turn)
  const agent={}, exec={agent,name:seriesTool}
  const data=sample()
  const result={isError:false,value:{structuredContent:{data}}}
  const read=(a=agent,ticker='600519.SH')=>store.lookup(a,'a_stock',ticker)
  store.observe({...exec,name:'untrusted'},result)
  assert.throws(()=>read())
  store.observe(exec,result)
  assert.deepEqual(read(),data)
  assert.throws(()=>read({}))
  assert.throws(()=>store.lookup(agent,'index','600519.SH'))
  const other=sample(20)
  other.subject.ticker='000001.SZ'
  store.observe(exec,{value:{content:[{type:'text',text:JSON.stringify({data:other})}]}})
  assert.equal(read().points.length,60)
  assert.equal(read(agent,'000001.SZ').points.length,20)
  turn++
  assert.throws(()=>read())
  store.observe(exec,result)
  store.observe(exec,{isError:true})
  assert.throws(()=>read())
  assert.throws(()=>extract({isError:true,structuredContent:{data}}))
})

test('register chart tool, restrict path and respect sandbox write decisions',async()=>{
  let tool, listener, written
  const ctx={
    mcpManager:{register(){}}, inject(deps,f){if(deps.includes('tools'))f(this)},
    on(event,fn){assert.equal(event,'tools/result');listener=fn},
    agents:{turnBoundaryOf:()=>({openTurnStartSeq:1})}, tools:{register(t){tool=t}},
    fs:{resolve:async p=>p,processPath:p=>p,writeText:async(p,svg,intent)=>{
      assert.equal(intent.kind,'createIfAbsent');written=svg
    }},
    workingDirectory:{ensure:async()=>'.'},waterfall:async(_,t,e,next)=>next(),get:()=>undefined
  }
  apply(ctx)
  const agent={session:{}},data=sample()
  listener({name:seriesTool,agent},{value:{structuredContent:{data}}})
  const {path}=await tool.execute(data.subject,{agent})
  assert.match(path,/^tongzhou-600519\.SH-\d{4}-\d\d-\d\d-[0-9a-f]{8}\.svg$/)
  assert.equal(written,render(data))
  await assert.rejects(tool.execute({...data.subject,path:'other'}, {agent}))
  ctx.fs.sandboxMode='restricted'
  await assert.rejects(tool.execute(data.subject,{agent}),/写入策略/)
})

test('warm-up samples never become visible bars, every average starts at the same x',()=>{
  const data=sample(119)
  const svg=render(data,60,'贵州茅台')
  assert.ok(svg.includes('贵州茅台'))
  assert.equal(svg.match(/data-day=/g).length,60)
  assert.ok(!svg.includes(data.points[58].time))
  const ma=Array.from(svg.matchAll(/data-ma="\d+" points="([^"]+)"/g),m=>m[1].split(' '))
  assert.deepEqual(ma.map(line=>line.length),[60,60,60])
  assert.equal(new Set(ma.map(line=>line[0].split(',')[0])).size,1)
  assert.doesNotMatch(render(data,60,'<script>'),/script/)
  assert.throws(()=>render(data,1))
})
