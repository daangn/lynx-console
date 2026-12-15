---
"lynx-console": patch
---

Cap the data the console holds, so memory no longer keeps growing over a long session.

- Keep only the latest 500 logs and the latest 200 Network / Performance entries, dropping the oldest first.
- Store request / response bodies up to 50,000 chars and append `… [truncated: body exceeded the 50000-char limit, showing the first 50000 chars]` to longer ones. Streaming responses (SSE, etc.) keep only the latest 50,000 chars, so the latest events stay visible on long-lived connections, and get a `[truncated: stream exceeded the 50000-char limit, showing the latest 50000 chars]` prefix. Streams of requests that are gone from the Network tab are no longer recorded.
- Print Network / Performance summary lines to the DevTool console only, and stop pushing them into the log list (`state.logs`). The panel already renders these rows from the Network / Performance records, so nothing changes on screen and the duplicated data is gone. `logs` from `useConsole()` now contains only `console` logs.
- Store response bodies raw, and pretty-print JSON only when rendering or searching. `responseBody` from `useNetwork()` is now the raw, non-indented body.
- JSON bodies are shown in standard JSON format (quoted keys). Only responses with a JSON Content-Type are pretty-printed. JSON truncated at 50,000 chars can't be parsed, so it is shown raw.
- Clearing the Network tab before a response arrives no longer logs a `Cannot update network entry` error. Such requests still print their log to the DevTool console when they finish.
