import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../dsh/plugin/index.js'

test('DSH registers one research server and a matching native account', () => {
  const servers = []
  const accounts = []
  let disposed = false
  let cleanup
  apply({
    mcpManager: { register: (name, config) => servers.push({ name, config }) },
    inject(deps, install) {
      if (deps.includes("tools")) return
      assert.deepEqual(deps, ['mcpAccounts'])
      install({
        effect(activate) { cleanup = activate() },
        mcpAccounts: { register(account) {
          accounts.push(account)
          return () => { disposed = true }
        } }
      })
    }
  })
  assert.equal(servers.length, 1)
  assert.equal(accounts.length, 1)
  assert.equal(servers[0].config.transport, 'streamable-http')
  assert.equal(servers[0].config.url, 'https://mcp-gateway.textmind-gz.com/mcp/tongzhou-research')
  assert.equal(servers[0].config.oauth.scope, 'research:read')
  assert.equal(accounts[0].server, servers[0].name)
  assert.equal(accounts[0].packageName, 'dsh-tongzhou-fin-research')
  assert.equal(accounts[0].copy.connect, '连接同舟')
  cleanup()
  assert.ok(disposed)
})
