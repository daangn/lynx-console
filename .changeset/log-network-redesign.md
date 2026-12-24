---
"lynx-console": minor
---

Redesign the log and network rows.

- Logs take one line: the message first, then the local time. Only `info`, `warn` and `error` carry an icon.
- Collapsed objects show a preview such as `{user: 'alice', id: 1}`, and search matches it. Opened objects are a tree whose nested values open one by one.
- Network requests take one line with status, method, path, duration and start time. The detail starts with the full URL and the response, and JSON bodies use the same tree.
- Times are shown in the local time zone instead of UTC.
- The search and clear buttons float over the list, so the list gets more room.
- The initialization logs start with a plain `[LynxConsole]` instead of a green tag.
- The Network tab follows new requests and shows a jump-to-bottom button, like the Log tab. It stays in place while a request is open or a search is on.
