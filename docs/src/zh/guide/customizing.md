---
title: 自定义标签页与 ref
description: 自定义标签页、用代码打开控制台，以及按钮位置。
---

# 自定义标签页与 ref

## 用标签页筛选

控制台顶部的标签页同一时间只能选中一个。选中的标签页会高亮，并显示其中的条数，例如 `Log (12)`。

- `All` 显示全部。首次打开控制台时选中的就是它。
- 点另一个标签页会直接切换过去。
- 选中 `Log` 时，左侧会出现日志级别标签（`LOG` `INFO` `WARN` `ERROR`）。点一下标签可以隐藏或恢复该级别。
- 选中 `Network` 时，会切换到带匹配跳转的网络专用界面。
- 标签页放不下时，可以左右滑动标签栏。

点放大镜打开搜索框。搜索框不仅看打印出来的文本，也会搜索网络请求的 URL、请求头和请求 / 响应体。命中的网络行会
展开到匹配所在的区块并高亮。搜索时会显示命中的条数，例如 `3 / 42`。搜索词和网络专用界面共用，切换标签页也不会丢。

向上滚动阅读时，列表不会再跟着新日志往下走。这时会出现一个带新增条数（`3 new`）的箭头按钮，点一下就回到底部。

在底部输入框里运行的代码会先于结果记录到日志中，方便看出每个结果对应哪段代码。

## 添加自己的标签页

任何你需要的调试信息，都可以放进控制台的一个标签页里。带 `renderContent` 的标签页排在筛选标签页之后，
点击后会把整个正文替换成该内容。

```tsx
import LynxConsole, { type CustomTab } from 'lynx-console';

const customTabs: CustomTab[] = [
  {
    key: 'debug',
    label: 'Debug',
    renderContent: () => <text>自定义调试内容</text>,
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

## 把控制台日志筛进一个标签页

带 `filter` 的标签页会成为筛选标签页，只收集匹配的控制台条目。它和 `Log`、`Network`、`Perf` 并排，既可以和它们一起打开，也可以单独打开。

```tsx
import LynxConsole, { type CustomTab } from 'lynx-console';

const customTabs: CustomTab[] = [
  // 字符串：打印出来的文本包含它就匹配
  { key: 'track', label: 'Track', filter: 'track' },
  // 正则：打印出来的文本通过 test 就匹配
  { key: 'auth', label: 'Auth', filter: /^auth / },
  // 函数：逐条自行判断
  { key: 'errors', label: 'Errors', filter: (entry) => entry.level === 'error' },
];

console.log('%ctrack%c screen_view', 'color:#db2777;font-weight:bold', '', { screen: 'home' }); // 打开 Track 标签页后就能看到
```

字符串和正则筛选看的是实际打印出来的文本：先去掉 `%c` 样式字符串，并应用 `%s` / `%d`。`%c` 样式在标签页里同样会渲染，所以用彩色标签标记一类日志很方便。

匹配的条目按普通日志行的样式渲染。想自己绘制每一条，传 `renderEntry`，它在只选中该标签页时生效：

```tsx
import { isNetworkLog } from 'lynx-console';

{
  key: 'net',
  label: 'Net',
  filter: isNetworkLog, // 只要网络条目
  renderEntry: (entry) => <text>{String(entry.args[0])}</text>,
}
```

## 用代码开关控制台

通过 `LynxConsoleHandle` 可以自己打开和关闭面板。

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

把 `close()` 接到返回键的处理逻辑里，按返回键就能关掉控制台。

## 悬浮按钮的位置

默认是 `{ right: 16, bottom: 84 }`，四个方向互相独立：

```tsx
<LynxConsole initialPosition={{ top: 50, left: 16 }} />
```

用户拖动过按钮之后，拖出来的位置会盖过 `initialPosition`。

## 主题和安全区域

```tsx
<LynxConsole theme="dark" safeAreaInsetBottom="34px" />
```

`safeAreaInsetBottom` 默认是 `"50px"`。

## 宽屏上的侧边面板

当 LynxView 的宽度大于高度时，控制台会作为贴在右侧的侧边面板打开。

判断依据是 LynxView 而不是设备：控制台在打开时测量 root，并跟随 `onWindowResize`，
所以折叠或旋转会在两种形态之间切换。

侧边面板会一直顶到屏幕上方，因此内容会留出 `safeAreaInsetTop`（默认 `"24px"`）的内边距。
如果宿主的状态栏高度不同，可以自行传入。

```tsx
<LynxConsole safeAreaInsetTop="44px" />
```

## 在 overlay 中打开

默认情况下，面板以 `position: fixed` 绘制在挂载 `LynxConsole` 的页面里，如果父元素有自己的层叠或裁剪，
面板可能会被遮住。传入 `useOverlay` 后会在 Lynx `<overlay>` 中打开，浮在页面上方的原生层，
Android 返回键也能关闭它。overlay 会覆盖整个屏幕，因此底部面板和侧边面板按设备屏幕比例而不是 LynxView
来决定，`safeAreaInsetBottom` 也以屏幕底部为基准。

```tsx
<LynxConsole useOverlay />
```

`<overlay>` 不是 Lynx Engine 的内置元素，需要宿主应用注册后才能使用，请只在已注册的环境中开启。

## 接入复制按钮

Lynx 没有剪贴板 API，控制台无法自己复制。传入 `onCopy` 后，Network 条目会出现复制按钮，并把对应的文本交给你。
用应用自己的原生模块写入剪贴板即可。

```tsx
// MyClipboardModule 只是示例名称，指应用自己实现的原生模块。lynx-console 不提供这样的模块
<LynxConsole onCopy={(text) => NativeModules.MyClipboardModule.setString(text)} />
```

- `cURL` — 把请求生成为 `curl` 命令，包含方法、URL、请求头和正文。
- `Copy` — 原样给出请求或响应正文。

## 替换悬浮按钮

### 1. 使用自己的按钮

传入 `renderFloatingButton` 可替换整个默认按钮，包括重新加载按钮。将 `open` 绑定到点击事件即可打开控制台，`isOpen` 表示面板是否打开。按钮的外观和位置由你决定。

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

### 2. 添加重新加载按钮和拖动

在按钮组件中使用公开的 `useFloatingButtonDrag` Hook。将 `dragHandlers` 展开到可拖动容器，将 `stopDragHandlers` 展开到重新加载等独立操作按钮。Hook 会处理触摸和鼠标的差异，并避免点击重新加载时同时打开控制台。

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

当 `dragOverlayHandlers` 存在时，请渲染透明遮罩，以便网页端的鼠标离开按钮后仍可继续拖动。遮罩的 z-index 应高于页面内容、低于按钮。不要再给拖动容器绑定 `bindtap={open}`，Hook 已处理点击。

请在 `MyFloatingButton` 组件内调用 Hook，不要直接在 `renderFloatingButton` 回调中调用。Hook 会自动读取 `LynxConsole.initialPosition`，只需调用 `useFloatingButtonDrag({ onTap: open })`。显式传给 Hook 的 `initialPosition` 优先；两处都省略时使用 `{ right: 16, bottom: 84 }`。Hook 会记住当前运行时中最后拖动的位置，锚点相同时与默认按钮共享。

### 3. 切换回默认按钮

```tsx
<LynxConsole
  renderFloatingButton={
    enabled && (({ open }) => <MyFloatingButton open={open} />)
  }
/>
```

`enabled` 为 false 时显示默认按钮，省略此属性也一样。渲染回调返回 `null` 则隐藏按钮，此时可通过其他控件调用 `ref.open()`。
