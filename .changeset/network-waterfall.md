---
"lynx-console": minor
---

Add a waterfall chart to the Network tab.

- The new chart button in the toolbar switches between the list and the chart, which looks like Timeline in the Perf tab.
- The chart covers the first 3 seconds after the first request. Blue bars are sequential requests, each started right after the one before it ended, that led to the last response, red ones failed, and a bar that goes past 3 seconds ends with a `//` mark.
- Tapping a row in the chart cuts the chart below that row and opens the request there.
- In the list, status codes are gray unless the request failed, durations of 1 second or more are bold, and paths line up.
