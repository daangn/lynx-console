---
title: Custom Tabs & Ref
description: Custom tabs, opening the console from code, and button placement.
---

# Custom Tabs & Ref

## Filtering with tabs

Only one tab at the top of the console is selected at a time. The selected tab is highlighted and shows how many
entries it holds, like `Log (12)`.

- `All` shows everything. It is selected when the console first opens.
- Tap another tab to switch to it right away.
- With `Log` selected, level chips (`LOG` `INFO` `WARN` `ERROR`) appear on the left. Tap a chip to hide or show that level.
- With `Network` selected, the body switches to the network-only view with match navigation.
- When the tabs don't fit, the tab bar scrolls sideways.

Tap the magnifier to open the search field. It looks at the printed text as well as the URL, headers and body of each
network request. A matched network row is expanded on the section that matched, with the hit highlighted. While you
search, the field shows how many entries matched, like `3 / 42`. The query is shared with the network-only view, so it
survives switching tabs.

While you scroll up to read, the list stops following new logs. An arrow button appears with the number of logs that
piled up (`3 new`); tap it to jump back to the bottom.

Code you run from the input at the bottom is logged before its result, so you can tell which code each result came from.

## Adding your own tab

You can put any debugging information you need into a console tab. A tab with `renderContent`
comes after the filter tabs, and tapping it replaces the whole body with that content.

```tsx
import LynxConsole, { type CustomTab } from 'lynx-console';

const customTabs: CustomTab[] = [
  {
    key: 'debug',
    label: 'Debug',
    renderContent: () => <text>Custom debug content</text>,
  },
];

function App() {
  return (
    <view>
      <LynxConsole customTabs={customTabs} />
    </view>
  );
}
```

## Filtering console logs into a tab

A tab with `filter` becomes a filter tab that collects only the console entries that match. It sits next to `Log`, `Network` and `Perf`, so you can turn it on alongside them or on its own.

```tsx
import LynxConsole, { type CustomTab } from 'lynx-console';

const customTabs: CustomTab[] = [
  // string: matches when the printed text contains it
  { key: 'track', label: 'Track', filter: 'track' },
  // RegExp: matches when the printed text passes the test
  { key: 'auth', label: 'Auth', filter: /^auth / },
  // function: decide per entry
  { key: 'errors', label: 'Errors', filter: (entry) => entry.level === 'error' },
];

console.log('%ctrack%c screen_view', 'color:#db2777;font-weight:bold', '', { screen: 'home' }); // shows up once the Track tab is on
```

String and RegExp filters look at the text as it is printed: `%c` style strings are dropped and `%s` / `%d` are applied first. `%c` styling is rendered in the tab too, so a colored chip is an easy way to mark a log family.

Matched entries are rendered like every other row. Pass `renderEntry` to draw each entry yourself — it applies when that tab is the only one active:

```tsx
import { isNetworkLog } from 'lynx-console';

{
  key: 'net',
  label: 'Net',
  filter: isNetworkLog, // only the network rows
  renderEntry: (entry) => <text>{String(entry.args[0])}</text>,
}
```

## Controlling the console from code

`LynxConsoleHandle` lets you open and close the panel yourself.

```tsx
import { type LynxConsoleHandle } from 'lynx-console';
import { lazy, useRef } from '@lynx-js/react';

const LynxConsole = lazy(() => import('lynx-console'));

function App() {
  const consoleRef = useRef<LynxConsoleHandle>(null);

  const toggleConsole = () => {
    if (consoleRef.current?.isOpen()) {
      consoleRef.current.close();
    } else {
      consoleRef.current?.open();
    }
  };

  return (
    <view>
      <Suspense>
        <LynxConsole ref={consoleRef} />
      </Suspense>
    </view>
  );
}
```

Wire `close()` into your back-press handler to dismiss the console with the back button.

## Placing the floating button

The default is `{ right: 16, bottom: 84 }`, and each side is independent:

```tsx
<LynxConsole initialPosition={{ top: 50, left: 16 }} />
```

Once the user drags the button, the dragged position wins over `initialPosition`.

## Theme and safe area

```tsx
<LynxConsole theme="dark" safeAreaInsetBottom="34px" />
```

`safeAreaInsetBottom` defaults to `"50px"`.

## Side panel on wide screens

When the LynxView is wider than it is tall, the console opens as a panel docked to the right edge.

The layout follows the LynxView, not the device: the console measures the root on open and follows
`onWindowResize`, so folding or rotating switches it between the two shapes.

Because a side panel reaches the top of the screen, its content is inset by `safeAreaInsetTop` (`"24px"` by
default). Pass the status bar height of your host if that default does not fit.

```tsx
<LynxConsole safeAreaInsetTop="44px" />
```

## Opening in an overlay

By default the panel is drawn with `position: fixed` in the page that mounts `LynxConsole`, so a parent
with its own stacking or clipping can cover it. Pass `useOverlay` to open it inside Lynx `<overlay>`
instead. It then floats on a native layer above the page, and the Android back button closes it.
The overlay covers the whole screen, so the panel picks bottom or side from the device screen rather
than the LynxView, and `safeAreaInsetBottom` is measured from the bottom of the screen.

```tsx
<LynxConsole useOverlay />
```

`<overlay>` is not built into the Lynx Engine. The host app has to register it, so turn this on only
where it is available.

## Wiring up copy buttons

Lynx has no clipboard API, so the console can't copy on its own. Pass `onCopy` and Network entries get copy buttons
that hand you the text. Write it to the clipboard with your app's native module.

```tsx
// MyClipboardModule stands for a native module your app provides. lynx-console ships none
<LynxConsole onCopy={(text) => NativeModules.MyClipboardModule.setString(text)} />
```

- `cURL` — builds the request as a `curl` command with its method, URL, headers and body.
- `Copy` — gives the request or response body as is.

## Replacing the floating button

### 1. Use your own button

Pass `renderFloatingButton` to replace the whole default button, including reload. Connect `open` to your tap event; `isOpen` tells you whether the panel is open. Your component controls its own appearance and position.

```tsx
import LynxConsole from 'lynx-console';

<LynxConsole
  renderFloatingButton={({ open }) => (
    <view
      style={{ position: 'fixed', right: '16px', bottom: '84px', zIndex: 9997 }}
      bindtap={open}
    >
      <text>Open console</text>
    </view>
  )}
/>
```

### 2. Add a reload button and dragging

Use the public `useFloatingButtonDrag` hook inside your button component. Spread `dragHandlers` on the draggable wrapper and `stopDragHandlers` on independent controls such as reload. The hook handles touch/mouse differences and prevents a reload tap from opening the panel.

```tsx
import LynxConsole, { useFloatingButtonDrag } from 'lynx-console';

function MyFloatingButton({ open }: { open: () => void }) {
  const { positionStyle, dragHandlers, stopDragHandlers, dragOverlayHandlers } =
    useFloatingButtonDrag({
      onTap: open,
    });

  return (
    <>
      {dragOverlayHandlers && (
        <view
          style={{
            position: 'fixed', top: 0, left: 0,
            width: '100vw', height: '100vh', zIndex: 9996,
          }}
          {...dragOverlayHandlers}
        />
      )}
      <view
        style={{
          position: 'fixed', ...positionStyle, zIndex: 9997,
          display: 'flex', flexDirection: 'row', alignItems: 'center',
          padding: '8px', gap: '12px', borderRadius: '16px',
          backgroundColor: '#eeeeee',
        }}
        {...dragHandlers}
      >
        <text style={{ color: '#222222' }}>Console</text>
        <view
          {...stopDragHandlers}
          bindtap={() => lynx.reload({}, () => {})}
        >
          <text style={{ color: '#222222' }}>↻</text>
        </view>
      </view>
    </>
  );
}

<LynxConsole
  initialPosition={{ right: 30, bottom: 200 }}
  renderFloatingButton={({ open }) => <MyFloatingButton open={open} />}
/>
```

Render the transparent overlay when `dragOverlayHandlers` is present: it keeps receiving mouse events when the pointer leaves the button on web. Keep its z-index below the button and above page content. Do not add another `bindtap={open}` to the draggable wrapper; the hook handles taps.

Call hooks inside `MyFloatingButton`, not directly inside `renderFloatingButton`. The hook automatically uses `LynxConsole.initialPosition`. You only need `useFloatingButtonDrag({ onTap: open })`. An explicit hook `initialPosition` overrides that value; without either, it uses `{ right: 16, bottom: 84 }`. The hook remembers the last dragged position in this runtime and shares it with the default button when anchors match.

### 3. Switch back to the default button

```tsx
<LynxConsole
  renderFloatingButton={
    enabled && (({ open }) => <MyFloatingButton open={open} />)
  }
/>
```

When `enabled` is false, the default button appears. Omitting the prop does the same. Returning `null` from the renderer hides the button instead; use `ref.open()` from another control.
