---
title: API Reference
description: Props, the console handle, and the monitor init functions.
---

# API Reference

## `LynxConsole` props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `theme` | `"light" \| "dark"` | `"light"` | Console UI theme. |
| `safeAreaInsetBottom` | `string` | `"50px"` | Bottom safe area inset for the panel. |
| `safeAreaInsetTop` | `string` | `"24px"` | Top safe area inset, used only when the console opens as a side panel (see below). |
| `customTabs` | `CustomTab[]` | `undefined` | Extra tabs to show in the console. |
| `showDataTab` | `boolean` | `true` | Shows the built-in `Data` tab with init data, `lynx.__globalProps` and `SystemInfo`. |
| `useOverlay` | `boolean` | `false` | Opens the panel inside Lynx `<overlay>` so it floats above the page wherever `LynxConsole` is mounted. The host app must register the `overlay` element (see below). |
| `onCopy` | `(text: string) => void` | `undefined` | Receives the text when a copy button is tapped. Lynx has no clipboard API, so write it to the clipboard with your own native module. Copy buttons only show when this is set. |
| `initialPosition` | `{ top?: number; left?: number; right?: number; bottom?: number }` | `{ right: 16, bottom: 84 }` | Initial position (px) of the floating button. Each side is independent, so you can anchor it to any corner (e.g. `{ top: 50, left: 16 }`). When both `top` and `bottom` (or both `left` and `right`) are given, `top` / `left` win. Once the user drags the button, the saved position takes precedence. |
| `renderFloatingButton` | `false \| ((props: FloatingButtonRenderProps) => ReactNode)` | `undefined` | Replaces the default button and reload control. Receives `open` and `isOpen`. Return `null` to hide it. The hook automatically uses `LynxConsole.initialPosition`. You only need `useFloatingButtonDrag({ onTap: open })`. An explicit hook `initialPosition` overrides that value; without either, it uses `{ right: 16, bottom: 84 }`. Pass `false` (or omit the prop) to use the default button. Use `enabled && renderer` to switch conditionally. Returning `null` from the callback still hides the button. |

## `CustomTab`

A tab is either a content tab or a log filter tab. Filter tabs sit next to the built-in `Log` / `Network` / `Perf` tabs; content tabs sit after a divider and swap the whole body. Only one tab is active at a time.

| Property | Type | Description |
| --- | --- | --- |
| `key` | `string` | Unique identifier for the tab. |
| `label` | `string` | Tab label text. |
| `renderContent` | `() => ReactNode` | Content tab: renders the tab content. |
| `filter` | `string \| RegExp \| (entry: LogEntry) => boolean` | Filter tab: shows only console entries that match. A string matches when the printed text (after `%c` / `%s` formatting) contains it, a RegExp when that text passes the test. |
| `renderEntry` | `(entry: LogEntry) => ReactNode` | Filter tab, optional: renders one matched entry when that tab is the only active one. Defaults to the standard log row. |

## `LynxConsoleHandle`

Available through a `ref` on `LynxConsole`.

| Method | Description |
| --- | --- |
| `open()` | Opens the console. |
| `close()` | Closes the console. |
| `isOpen()` | Returns whether the console is open. |

## Monitor initialization

Imported from `lynx-console/setup`, called at your app's entry point.

| Function | Description |
| --- | --- |
| `initLogMonitor(options?)` | Captures `console.log`, `info`, `debug`, `warn` and `error`. |
| `initMainThreadConsole()` | Captures console output from the main thread. Requires `initLogMonitor()` first. |
| `initNetworkMonitor(options?)` | Intercepts and records `fetch` requests. |
| `initPerformanceMonitor()` | Collects performance metrics. |

Tabs are only rendered for monitors that were initialized. With no tab active, every entry shows.

`initLogMonitor({ maxLogs })` and `initNetworkMonitor({ maxNetworks })` change how many logs and requests are kept (defaults 500 and 200). The monitors don't print what they record to the console. Read it from `globalThis.__LYNX_CONSOLE__.state` instead. See [Lynx DevTool](/guide/devtool).

## `isNetworkLog(entry)` / `isPerformanceLog(entry)`

Return whether a `LogEntry` is a network or performance row that the Log tab draws from the monitor's records. Meant for a filter tab: `filter: isNetworkLog`.

## `useFloatingButtonDrag`

A public hook for draggable custom buttons. Import it and `UseFloatingButtonDragOptions` / `InitialPosition` from `lynx-console`.

```tsx
const drag = useFloatingButtonDrag({ onTap: open });
```

| Option | Type | Description |
| --- | --- | --- |
| `onTap` | `() => void` | Callback for a tap without dragging. |
| `initialPosition` | `InitialPosition` | The hook automatically uses `LynxConsole.initialPosition`. You only need `useFloatingButtonDrag({ onTap: open })`. An explicit hook `initialPosition` overrides that value; without either, it uses `{ right: 16, bottom: 84 }`. |

| Return | Description |
| --- | --- |
| `positionStyle` | Position styles to spread onto a fixed wrapper. |
| `dragHandlers` | Spread onto the draggable wrapper; includes tap handling. |
| `stopDragHandlers` | Spread onto independent child controls, then add their own `bindtap`. |
| `dragOverlayHandlers` | Render a full-screen transparent overlay with these handlers when non-null (web). |
| `phase` | `idle`, `dragging`, or `releasing`; useful for visual feedback. |
