// Static SVG, no scripts, remote resources or raw server-provided markup.
import { validate } from './evidence.js'

const rise = '#cf3e4f', fall = '#008674', flat = '#64748b'
const colors = ['#285cc2', '#d58c0a', '#8754c7']
const ink = '#162d47', muted = '#567087', grid = '#e4ebf2'
const markets = { a_stock: 'A 股', etf: 'ETF', hk_stock: '港股', index: '指数', concept: '概念' }
const prices = { CNY: '元', HKD: '港元', points: '点' }
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const r = n => Number(n.toFixed(3))
const volumeLabel = n => n >= 1e8 ? r(n/1e8)+' 亿' : n >= 1e4 ? r(n/1e4)+' 万' : String(n)

export function render(data, bars, label) {
  const { subject, points: all, overlays: averages, quality, unit } = validate(data)
  if (bars !== undefined && (!Number.isInteger(bars) || bars < 2 || bars > 500)) throw new Error('日线根数应为 2 至 500。')
  const points = all.slice(-(bars ?? all.length))
  const overlays = averages.map(m => ({window:m.window, points:m.points.slice(-points.length)}))
  const company = typeof label === 'string' && /^[\p{L}\d *.-]{1,12}$/u.test(label) ? label + '  ' : ''
  const last = points.at(-1), n = points.length
  const volume = points.filter(p => p.volume != null).map(p => p.volume)
  const hasVol = volume.length > 0
  const maxVol = Math.max(1, ...volume)
  const w = Math.max(1120, 140 + 4.5*n), h = hasVol ? 744 : 590
  const left = 42, right = w - 122, top = 160, bottom = 488, base = 642
  const step = (right-left)/n, bar = Math.min(24, step*.67)
  const x = i => r(left + step*(i+.5))
  const ma = overlays.flatMap(m => m.points.map(p => p.value))
  const hi = Math.max(...points.map(p => p.high), ...ma)
  const lo = Math.min(...points.map(p => p.low), ...ma)
  const pad = Math.max((hi-lo)*.08, hi*.001)
  const y = price => r(top+(hi+pad-price)/(hi-lo+2*pad)*(bottom-top))
  const digits = Math.min(6, Math.max(2, subject.market === 'etf' || subject.market === 'hk_stock' ? 3 : 2,
    Math.ceil(-Math.log10((hi-lo+2*pad)/10))))
  const fmt = price => price.toFixed(digits)
  const state = { complete:'已收盘', partial:'盘中 · 末根未收盘', unknown:'末根收盘状态未知' }[quality.latest_bar_status]
  const heading = company+markets[subject.market]+'  '+subject.ticker+'   /   日 K'
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" font-family="system-ui, PingFang SC, Microsoft YaHei, sans-serif" font-variant-numeric="tabular-nums">`,
    `<title>${esc(heading)} · ${n} 个交易日 · ${last.time}</title>`,
    `<rect width="100%" height="100%" fill="white"/>`
  ]
  const text = (a,b,s,size=15,color=muted,anchor='start',weight=400) =>
    out.push(`<text x="${a}" y="${b}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}">${esc(s)}</text>`)
  const line = (a,b,c,d,color=grid,width=1) =>
    out.push(`<path d="M${a} ${b} L${c} ${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`)
  text(left,48,heading,heading.length>28?20:26,ink,'start',700)
  text(w-left,46,points[0].time+'  —  '+last.time+'   ·   '+n+' 根   ·   '+state,17,
    quality.latest_bar_status === 'complete' ? muted : '#af5800','end',600)
  text(left,88,'开  '+fmt(last.open)+'     高  '+fmt(last.high)+'     低  '+fmt(last.low)+'     '+
    (quality.latest_bar_status === 'complete'?'收':'最新')+'  '+fmt(last.close)+'  '+prices[unit.price],18,ink,'start',600)
  text(w-left,88,'未复权  /  '+prices[unit.price],15,muted,'end')
  overlays.forEach((m,i) => text(left+200*i,126,'MA'+m.window+'   '+fmt(m.points.at(-1).value),16,colors[i],'start',600))
  text(w-left,126,'阳线',15,rise,'end',600)
  text(w-left-64,126,'阴线',15,fall,'end',600)
  for (let i=0;i<=5;i++) {
    const t=r(top+(bottom-top)*i/5)
    line(left,t,right,t)
    text(right+14,t+5,fmt(hi+pad-(hi-lo+2*pad)*i/5),14)
  }
  const ticks = Math.min(n, Math.floor((right-left)/145))
  for (let i=0;i<ticks;i++) {
    const idx=Math.round(i*(n-1)/(ticks-1))
    line(x(idx),top,x(idx),bottom,'#eff3f7')
    text(Math.min(right-36,Math.max(left+36,x(idx))),h-62,points[idx].time,14,muted,'middle')
  }
  if (hasVol) {
    text(left,527,'成交量  /  '+(unit.volume==='shares'?'股':'源单位')+'    '+(last.volume==null?'末日缺失':volumeLabel(last.volume)),15,ink,'start',600)
    line(left,base,right,base)
    line(left,base-92,right,base-92)
    text(right+14,base-87,volumeLabel(Math.max(...volume)),14)
  }
  points.forEach((p,i) => {
    const color = p.close>p.open ? rise : p.close<p.open ? fall : flat
    const mid = x(i), a = y(p.open), b = y(p.close)
    out.push(`<g data-day="${p.time}"><title>${p.time}  开 ${p.open}  高 ${p.high}  低 ${p.low}  收/最新 ${p.close}  量 ${p.volume??'缺失'}</title>`)
    line(mid,y(p.high),mid,y(p.low),color,1.25)
    if (Math.abs(a-b)<1) line(r(mid-bar/2),b,r(mid+bar/2),b,color,1.6)
    else out.push(`<rect x="${r(mid-bar/2)}" y="${Math.min(a,b)}" width="${r(bar)}" height="${r(Math.abs(a-b))}" fill="${color}"/>`)
    if (p.volume != null) {
      const height = r(92*p.volume/maxVol)
      out.push(`<rect x="${r(mid-bar/2)}" y="${r(base-height)}" width="${r(bar)}" height="${height}" fill="${color}" opacity=".68"/>`)
    }
    out.push('</g>')
  })
  overlays.forEach((m,i) => {
    const xy=m.points.map((p,j) => x(j+n-m.points.length)+','+y(p.value)).join(' ')
    if (m.points.length===1) out.push(`<circle cx="${x(n-1)}" cy="${y(m.points[0].value)}" r="3" fill="${colors[i]}"/>`)
    else out.push(`<polyline data-ma="${m.window}" points="${xy}" fill="none" stroke="${colors[i]}" stroke-width="1.9" stroke-linejoin="round"/>`)
  })
  line(left,h-44,w-left,h-44)
  text(left,h-16,'同舟金融研究   /   公开市场日线行情   ·   仅供研究参考',14)
  const flags = []
  if (bars > n) flags.push('仅有 '+n+' 根')
  if (typeof quality.data_timestamp === 'string' && Number.isFinite(Date.parse(quality.data_timestamp))) {
    const stamp = new Date(Date.parse(quality.data_timestamp)+8*3600000).toISOString().slice(0,16).replace('T',' ')
    flags.push('取数 '+stamp+' 北京时间')
  }
  if (!hasVol) flags.push('未返回成交量')
  else if (volume.length<n) flags.push('缺量日期留空')
  if (Number.isInteger(quality.dropped_rows) && quality.dropped_rows>0) flags.push('已剔除 '+quality.dropped_rows+' 条异常记录')
  text(w-left,h-16,flags.join('  ·  '),14,muted,'end')
  return out.join('\n')+'\n</svg>\n'
}
