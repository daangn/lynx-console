---
title: Lynx DevTool
description: 在 Lynx DevTool 里读取网络记录。
---

# Lynx DevTool

Lynx DevTool 没有 Network 面板。要让 AI agent 通过 DevTool MCP 查看请求记录，执行下面的代码：

```js
globalThis.__LYNX_CONSOLE__.state.networks
```

性能记录在 `state.performances` 里，控制台日志在 `state.logs` 里。
