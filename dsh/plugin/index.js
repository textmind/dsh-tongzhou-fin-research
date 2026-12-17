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
