---
title: Lynx DevTool
description: Reading network records from Lynx DevTool.
---

# Lynx DevTool

Lynx DevTool has no Network panel. To let an AI agent read the request records through the DevTool MCP, run this code:

```js
globalThis.__LYNX_CONSOLE__.state.networks
```

Performance entries are in `state.performances`, and console logs are in `state.logs`.
