![同舟股市投研专家 · TextMind for DeepSeek Harness](./assets/tongzhou-dsh.jpg)

<p align="center">
  <a href="https://github.com/textmind/dsh-tongzhou-fin-research/tags"><img alt="插件版本" src="https://img.shields.io/github/v/tag/textmind/dsh-tongzhou-fin-research?label=DSH%20Plugin&color=2854bd"></a>
  <img alt="MCP 只读授权" src="https://img.shields.io/badge/MCP-research%3Aread-087e83">
</p>

<p align="center">
  <a href="#安装同舟">安装同舟</a>　·　<a href="#试着问同舟">提问示例</a>　·　<a href="https://github.com/textmind/dsh-tongzhou-fin-research/issues">反馈问题</a>
</p>

在 [DeepSeek Harness](https://deepseek.com/harness/) 中查一只股票的收盘价，接着读公司公告、对比研报，再沿产业链追踪影响。同舟把行情与研究资料接入同一段对话，支持按交易日、披露时间和原始来源核对结果。

## 安装同舟

打开 DSH **插件 → 实验性插件**，启用 **自定义插件索引**。进入 **发现 → 添加索引源**，复制下面这一行。

```text
https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/dsh/index.json
```

1. 在「同舟金融研究」中找到 **同舟股市投研专家**，核对包名 `dsh-tongzhou-fin-research` 和上方来源域名，点击 **安装 → 立即启用**。
2. 点击 **连接同舟**，在浏览器中登录并确认只读授权。选择过「稍后」的用户，可以从插件详情页重新进入。
3. 返回 DSH，看到 **已连接** 后新建会话，试试下面的问题。

<details>
<summary>查看连接成功后的插件页面</summary>

![DSH 插件详情页显示同舟已连接，MCP 与本地技能加载组件均在运行](./assets/connected.png)

</details>

## 试着问同舟

| 任务 | 可以直接复制到 DSH 的问题 |
| --- | --- |
| 行情 | 查询贵州茅台最近一个已收盘交易日的收盘价，标出交易日期、币种和来源。 |
| 日 K 图（v0.28 起） | 画贵州茅台最近 60 个交易日的日 K 线，叠加 MA5、MA20、MA60 和成交量，标出未收盘数据。 |
| 复盘 | 复盘今天的 A 股市场。分开列出全天涨跌幅和收盘前一分钟涨跌幅，注明各自的比较基准。 |
| 公告 | 找出宁德时代最近一份定期报告，列出收入、净利润和经营现金流的同比变化，附原文出处。 |
| 研报 | 对比近一个月两份关于半导体设备的研报，分别列出共识、分歧和还需验证的假设。 |
| 产业 | 铜价变化会影响哪些下游环节？把公告已经证实的事实与根据成本结构推测的影响分开。 |

## 账号与数据

- **只读访问**　DSH 通过 OAuth 申请 `research:read` 权限。查询参数发送至同舟网关，实际覆盖范围与时间取决于账号权限和数据源。插件不执行交易。
- **断开连接**　在插件详情页点「退出登录」，也可以在同舟控制台撤销授权。反馈问题时请隐藏二维码、授权链接、令牌和个人信息。
- **版本兼容**　已在 DSH Web `0.3.0-rc.3` 和 `0.4.0-rc.1` 验证启动和技能加载。旧版手动接入用户请先备份配置并停用同名代理和技能，避免重复加载。

## 开发与验证

<a href="https://github.com/textmind/dsh-tongzhou-fin-research/actions/workflows/sync.yml"><img alt="发布校验" src="https://github.com/textmind/dsh-tongzhou-fin-research/actions/workflows/sync.yml/badge.svg"></a>

公开仓库包含 DSH 客户端源码、构建脚本和测试。每个版本会核对发布签名、技能文件清单和安装包完整性。查看[构建步骤](../README.md)、[同步记录](https://github.com/textmind/dsh-tongzhou-fin-research/actions/workflows/sync.yml)或 [DSH 官方插件索引说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md)。
