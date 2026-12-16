---
title: Lynx DevTool
description: Lynx DevTool 에서 네트워크 기록을 읽는 방법이에요.
---

# Lynx DevTool

Lynx DevTool 에는 Network 패널이 없어요. AI 에이전트가 DevTool MCP 로 요청 기록을 보게 하려면 아래 코드를 실행해요.

```js
globalThis.__LYNX_CONSOLE__.state.networks
```

성능 기록은 `state.performances`, 콘솔 로그는 `state.logs`에 있어요.
