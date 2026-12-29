import { randomUUID } from 'node:crypto'
import { createEvidenceStore } from './charts/evidence.js'
import { render } from './charts/kline.js'

export const name = 'tongzhou-fin-research'
export const inject = ['mcpManager']

const copy = {
  title: '同舟金融研究账号',
  connect: '连接同舟',
  activation: { title: '连接同舟金融研究', body: '在浏览器确认授权后，即可查询账号已开放的行情、公告与研报。' },
  detail: {
    disconnected: '请连接同舟账号，授予只读研究权限。',
    waitingBrowser: '请在浏览器中确认同舟授权。',
    authorizing: '正在验证同舟授权…',
    connecting: '正在连接同舟金融研究…',
    connected: '已连接同舟，可查询授权范围内的金融研究数据。',
    rejected: '同舟授权已失效，请重新连接。',
    scope: '缺少只读研究权限，请重新授权。'
  },
  signOut: { title: '断开同舟连接？', body: '将移除此配置中保存的授权，保留同舟账号和研究文件。' },
  notice: { connected: '同舟已连接', signedOut: '已断开同舟连接' }
}

export function apply(ctx) {
  ctx.inject(['tools', 'agents', 'fs', 'workingDirectory'], charts)
  const server = 'tongzhou-fin-research'
  ctx.mcpManager.register(server, {
    transport: 'streamable-http',
    url: 'https://mcp-gateway.textmind-gz.com/mcp/tongzhou-research',
    oauth: { credentialKey: 'mcp-client/tongzhou-fin-research', scope: 'research:read' },
    toolCallTimeoutMs: 120000
  })
  ctx.inject(['mcpAccounts'], scope => {
    scope.effect(() => scope.mcpAccounts.register({
      server, packageName: 'dsh-tongzhou-fin-research', copy
    }), 'Tongzhou plugin account')
  })
}

function charts(ctx) {
  const store = createEvidenceStore(agent => ctx.agents.turnBoundaryOf(agent.session).openTurnStartSeq)
  ctx.on('tools/result', store.observe)
  ctx.tools.register({
    name: 'tongzhou_draw_kline',
    description: '在工作区生成同舟日 K 线 SVG。先调用同舟 get_kline_series，再传入返回的 subject.market、subject.ticker。bars 是要显示的最近交易日数，label 是已核实的证券简称。无需传入行情数组。用 present 交付文件。',
    parameters: {
      type: 'object', additionalProperties: false, required: ['ticker', 'market'],
      properties: { ticker: { type: 'string' }, market: { type: 'string' },
        bars: { type: 'integer', minimum: 2, maximum: 500 }, label: { type: 'string', maxLength: 12 } }
    },
    output: {
      schema: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: { type: 'string' } } },
      render: (_, value) => [{ type: 'text', text: '请用 present 交付日 K 线文件 ' + value.path }]
    },
    async execute(args, exec) {
      if (!exec.agent || typeof args?.market !== 'string' || typeof args.ticker !== 'string'
          || Object.keys(args).some(k => !['market','ticker','bars','label'].includes(k))) throw new Error('请在当前会话提供 market 和 ticker。')
      const data = store.lookup(exec.agent, args.market, args.ticker)
      const svg = render(data, args.bars, args.label)
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const path = 'tongzhou-' + data.subject.ticker + '-' + data.points.at(-1).time + '-' + randomUUID().slice(0,8) + '.svg'
      const target = await ctx.fs.resolve(path, { cwd, signal: exec.signal })
      let policy
      if (ctx.fs.sandboxMode !== undefined) {
        policy = ctx.get('sandboxPolicy')?.resolve({ session: exec.agent.session, parent: exec.parent?.token })
        if (!policy) throw new Error('当前工作区未提供文件写入策略。')
      }
      const intent = await ctx.waterfall('fs/write-intent', target, exec, () => ({ kind: 'createIfAbsent' }))
      if (intent?.kind !== 'createIfAbsent') throw new Error('仅允许创建新的图表文件。')
      await ctx.fs.writeText(target, svg, intent, exec.signal, policy)
      return { path: ctx.fs.processPath(target) }
    }
  })
}
