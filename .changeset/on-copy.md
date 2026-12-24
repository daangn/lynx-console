---
"lynx-console": minor
---

Add the `onCopy` prop.

- Network entries get a `cURL` button and body `Copy` buttons that pass the text to the host app, which writes it to the clipboard. Lynx has no clipboard API, so the buttons only show when `onCopy` is set.
- The `Print to console` button on network bodies is removed. `Copy` takes its place when `onCopy` is set.
