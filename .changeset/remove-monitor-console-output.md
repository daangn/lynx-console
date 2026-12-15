---
"lynx-console": minor
---

Stop printing network and performance records to the console, and remove the `console` option.

- `initNetworkMonitor()` and `initPerformanceMonitor()` no longer print a summary line plus the entry for every request and performance entry. Lynx's `console.*` turns its arguments into strings even without DevTool attached, so each request cost an allocation as large as its bodies, and the DevTool inspector or Sentry console breadcrumbs could keep the entries alive.
- The `console` option and the `MonitorConsoleOptions` type are removed. Remove the `console` key from the options you pass to `initNetworkMonitor()` / `initPerformanceMonitor()`; keep `maxNetworks` if you set it.
- To inspect requests from Lynx DevTool, read `globalThis.__LYNX_CONSOLE__.state.networks` (and `performances`) in the DevTool console. The in-app Log tab still shows network and performance rows as before.
