# 同舟股市投研专家

由 [TextMind](https://www.textmind-gz.com) 维护的 DeepSeek Harness（DSH）插件。通过 DSH 原生账号授权连接同舟只读 MCP 服务，支持行情查询、公告与研报检索、产业链研究和市场复盘。可访问的数据和时效取决于同舟账号权限与上游数据。

## 安装

已在 DSH Web 0.3.0-rc.3 和 0.4.0-rc.1 验证插件加载。旧版手动接入用户请先备份设置并停用同名代理和技能，避免重复加载。

1. 在 DSH「插件」的「实验性插件」中启用「自定义插件索引」。
2. 进入「发现」→「添加索引源」，粘贴下方同舟维护的索引地址。
3. 选择「同舟股市投研专家」，核对包名 `dsh-tongzhou-fin-research` 和来源域名 `mcp-gateway.textmind-gz.com`，安装后点「立即启用」。
4. 点「连接同舟」，在运行 DSH 的电脑上完成浏览器授权。若选择「稍后」，可从插件详情页继续连接。

```text
https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/dsh/index.json
```

试着问「查询贵州茅台最近一个已收盘交易日的收盘价，注明证券代码、交易日和数据来源。」

## 日 K 绘图

试着问「画贵州茅台最近 60 个交易日的日 K 线，叠加 MA5、MA20、MA60 和成交量」。使用同舟当轮返回的未复权日线，按需多取均线计算所需的历史样本。可展示 2 至 500 根，缺失的成交量留空。盘中最后一根尚未定型。

插件只在请求绘图时创建新的工作区 SVG，使用 DSH 文件交付和预览。数据不足或工作区不可写时会报告限制。绘图工具不接收外部行情数组或文件路径。

## 权限和数据

插件使用 Streamable HTTP 和 DSH 的 OAuth 账号管理，申请 `research:read` 只读权限。查询所需参数会发给同舟网关。不要在对话、Issue 或日志中发送访问令牌、授权码、二维码或完整授权链接。断开连接可在插件详情页操作，也可在同舟控制台撤销授权。卸载前建议先断开账号。

研究结果供参考。插件不提供交易执行。该索引由同舟维护，使用 [DSH 自定义插件索引协议](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md)。

## 从源码构建与验证

需要 Python 3.11+、Node.js 22+、Make 和 curl。构建和测试无需登录同舟或调用金融数据接口。

```sh
make check
# 可选，用安装好的 DSH 在临时目录验证 Web 启动与工具注册
python3 tests/runtime.py "$(command -v dsh)"
```

- `dsh/plugin/` 包含 DSH 插件、原生账号文案和技能加载配置。
- `dsh/build.py` 校验同舟共享技能压缩包的 SHA-256，转换宿主指令，将 27 个技能和插件一起打包。插件版本与同舟共享源保持一致。
- `public/dsh/` 为本地生成目录，包含插件索引、图标、npm 元数据与安装包。`make check` 验证账号注册、文件清单与 SHA-512 完整性，不会向任何平台发布。

升级时更新共享源版本、经审核的技能文件清单和对应校验值、插件版本与发布时间。已发布版本的安装包应保持不变。发布前在独立 DSH 配置中验证从「发现」安装和启用的流程。
