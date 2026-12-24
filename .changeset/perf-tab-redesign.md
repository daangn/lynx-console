---
"lynx-console": minor
---

Redesign the Perf tab.

- Entries take one line: the name, the headline metric (FCP, FMP or FSP) or the duration, and the time.
- An opened entry uses the same layout as a network request, with Timeline, Details and Raw tabs.
- Timeline draws every timing in the entry along a time scale: engine stages, the background thread, the framework and the host platform. Time that no stage covers is marked as `Not measured`.
- Raw shows the entry as a tree, with a Copy button when `onCopy` is set.
- Lazy bundles are recorded too, with their download and decode time, size and load result.
- The jump-to-bottom button no longer stays at the bottom of the list on iOS after a tall row is opened.
