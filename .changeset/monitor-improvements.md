---
"lynx-console": minor
---

Improve what the monitors capture.

- `fetch` now returns the response as soon as it arrives. The network monitor reads the body from a copy afterwards, so the Network tab fills in the response body a moment later instead of holding the page's response until the body was read.
- `console.debug` is captured on both threads and shows up as a `DEBUG` level.
- Search now looks inside logged objects, so `console.log("user", { profile: { id: 123 } })` matches `123`. The row opens down to the matching value and highlights it. Custom tab filters still match printed text only.
- The request body of `fetch(new Request(...))` is recorded. Binary bodies are replaced with a note, and a plain object passed as the body shows its contents next to `[object Object]`, which is what is actually sent.
- While the console is open, bursts of logs, requests and performance entries are drawn in batches of 50ms instead of one render per entry. Rows already in the log list are not rendered again when a new log arrives.
- `onCopy` prop: Network entries get a `cURL` button and body `Copy` buttons that pass the text to the host app, which writes it to the clipboard. The buttons only show when `onCopy` is set.
- Network search now scrolls to the match itself. Moving through matches inside a long body used to leave the view at the top of the body.
- The `Print to console` button on network bodies is removed. `Copy` takes its place when `onCopy` is set.
