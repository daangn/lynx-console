---
"lynx-console": minor
---

Raise the per-body limit, cap the total size of stored network bodies, and make the entry caps configurable.

- Request / response bodies are now stored up to 200,000 chars (was 50,000), so typical large JSON responses such as feed pages are kept whole and stay pretty-printed. Streaming responses keep the latest 200,000 chars.
- All request and response bodies in the Network tab share a 2,000,000-char budget. When it is exceeded, the oldest entries are dropped first, on top of the 200-entry cap. The newest entry is always kept.
- Add `maxLogs` to `initLogMonitor()` and `maxNetworks` to `initNetworkMonitor()` to change how many logs (default 500) and network requests (default 200) are kept. Invalid values (non-numbers, below 1) fall back to the defaults.
