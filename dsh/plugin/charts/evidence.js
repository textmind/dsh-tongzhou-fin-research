// Only accept the canonical result of this plugin's own authenticated daily series.
export const seriesTool = 'mcp__tongzhou-fin-research__fin_data__get_kline_series'
const assert = condition => {
  if (!condition) throw new Error('日线证据不完整或格式异常，未生成图表。')
}

function date(value) {
  assert(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value))
  return value
}

export function validate(data) {
  assert(data?.schema_version === 'chart-evidence/1' && data.chart_type === 'candlestick_volume')
  const { subject, points, quality, unit, evidence_window: span, overlays = [] } = data
  assert(typeof subject?.ticker === 'string' && /^[A-Za-z0-9._-]{1,30}$/.test(subject.ticker))
  assert(['a_stock', 'hk_stock', 'index', 'etf', 'concept'].includes(subject.market))
  assert(span?.granularity === 'daily' && quality?.adjustment === 'none')
  assert(['ok', 'partial'].includes(quality.status) && ['partial', 'complete', 'unknown'].includes(quality.latest_bar_status))
  assert(Array.isArray(points) && points.length >= 2 && points.length <= 500 && quality.valid_rows === points.length)
  assert(['CNY', 'HKD', 'points'].includes(unit?.price) && ['shares','source_native'].includes(unit.volume))
  assert(span.start === points[0].time && span.end === points.at(-1).time)
  const times = new Map()
  for (const [i, p] of points.entries()) {
    assert(date(p.time) > (points[i - 1]?.time ?? ''))
    assert([p.low, p.high, p.open, p.close].every(Number.isFinite))
    assert(p.low > 0 && p.low <= Math.min(p.open, p.close) && Math.max(p.open, p.close) <= p.high)
    assert(p.volume == null || (Number.isFinite(p.volume) && p.volume >= 0))
    times.set(p.time, i)
  }
  assert(Array.isArray(overlays) && overlays.length <= 3 && new Set(overlays.map(m => m.window)).size === overlays.length)
  for (const m of overlays) {
    assert([5,10,20,30,60].includes(m.window) && Array.isArray(m.points))
    assert(m.points.length === points.length - m.window + 1 && m.points.length > 0)
    m.points.forEach((p, i) => assert(times.get(p.time) === i + m.window - 1 && Number.isFinite(p.value) && p.value > 0))
  }
  return { ...data, overlays }
}

export function extract(value) {
  assert(value && !value.isError)
  const body = value.structuredContent ?? JSON.parse(value.content.filter(c => c.type === 'text').map(c => c.text).join(''))
  assert(body && !body.error && body.success !== false)
  return validate(body.data ?? body)
}

// Per-agent, per-turn cache. Never use history or the latest result from another session.
export function createEvidenceStore(turnOf) {
  const cache = new WeakMap()
  return {
    observe(exec, result) {
      if (exec.name !== seriesTool || !exec.agent) return
      const turn = turnOf(exec.agent)
      let entry = cache.get(exec.agent)
      if (!entry || entry.turn !== turn) {
        entry = { turn, series: new Map() }
        cache.set(exec.agent, entry)
      }
      try {
        if (result.isError || turn == null) throw new Error('无有效行情')
        const data = extract(result.value)
        const key = data.subject.market + ':' + data.subject.ticker
        entry.series.set(key, data)
        if (entry.series.size > 12) entry.series.delete(entry.series.keys().next().value)
      } catch {
        cache.delete(exec.agent)
      }
    },
    lookup(agent, market, ticker) {
      const entry = cache.get(agent)
      const data = entry && entry.turn === turnOf(agent) && entry.series.get(market + ':' + ticker)
      if (!data) throw new Error('没有本轮该市场和代码的有效日线。请核对同舟授权及本轮行情结果，勿编造或使用历史数据。')
      return data
    }
  }
}
