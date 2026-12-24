[English](https://github.com/daangn/lynx-console/blob/main/package/README.md) | [한국어](https://github.com/daangn/lynx-console/blob/main/package/README_ko.md) | 简体中文

# lynx-console

可以嵌入 Lynx 应用的开发者控制台。实时查看控制台日志、网络请求和性能指标。

📖 **[文档站点](https://lynx-console.pages.dev/zh/)** — 指南、API 参考，以及可以在浏览器里直接运行的在线演示。

## 演示

在浏览器里打开 **[lynx-console.pages.dev](https://lynx-console.pages.dev/zh/)** 就能试用 — 首页内嵌了跑在 Lynx Web Platform 上的示例应用。

https://github.com/user-attachments/assets/13e82bd4-83d7-4e52-ba72-a72b59a8cb29

<img width="492" height="492" alt="lynxconsoleqrcodefullscreen" src="https://github.com/user-attachments/assets/ca735109-c531-44ce-bf81-3a61a61ac2e4" />

用 [Lynx Explorer](https://lynxjs.org/guide/start/quick-start.html#via-lynx-explorer-app) 应用扫描上面的二维码，就能体验演示。

## 功能

- **控制台日志** — 实时查看 `console.log`、`console.error` 等输出。支持级别过滤、关键字搜索、清空日志，还内置了 REPL
- **主线程控制台** — 主线程的日志会和后台线程的日志一起被捕获

https://github.com/user-attachments/assets/539fe31a-aca4-468d-b673-3b070b21cd08

- **网络监视器** — 查看 `fetch` 请求的方法、状态码、请求头、请求体和响应

https://github.com/user-attachments/assets/edda4778-ab8d-4cb9-a3c5-bd8c42c81bde

- **性能监视器** — 追踪 FCP（First Contentful Paint）等性能指标，并以时间线展示记录到的每个阶段，附带原始 entry 数据

https://github.com/user-attachments/assets/d231bdf5-71bb-483f-9bdb-5843279c1308

- **悬浮按钮** — 显示最新的 FCP 数值；点击打开控制台，长按拖动可以改变位置
- **可调整面板** — 拖动手柄调整大小：底部弹层调整高度（200–700px），侧边面板调整宽度（280–720px）；向外拖动即可关闭。触摸和 web 上的鼠标都支持
- **自适应布局** — 竖屏时作为底部弹层打开；当 LynxView 宽度大于高度时（展开的折叠屏、平板、横屏）作为右侧面板打开
- **标签页自动隐藏** — 只显示已初始化的监视器对应的标签页，没有初始化的不会出现
- **筛选标签页** — 选中一个标签页，只查看它的条目。点另一个标签页会直接切换；一个都不选时显示全部，再点一次已选中的就取消
- **自定义标签页** — 通过 `customTabs` prop 添加自己的标签页，或者给标签页一个 `filter`，只看你关心的控制台日志
- **对 Lynx DevTool 友好** — 网络请求和性能记录保存在 `globalThis.__LYNX_CONSOLE__.state` 里，在没有 Network 面板的 Lynx DevTool 控制台里也能直接读取。
- 支持**浅色/深色主题**

## 安装

```bash
yarn add lynx-console
```

### Peer Dependencies

```bash
yarn add @lynx-js/react @lynx-js/types
yarn add -D @types/react
```

## 使用方法

### 0. 配置构建（必需）

在 `rsbuild.config.ts` 里加上（仍在使用 Rspeedy 的话，加在 `lynx.config.ts` 里）：

```typescript
export default defineConfig({
  source: {
    define: {
      console: "globalThis.console",
      fetch: "lynx.fetch",
    },
  },
});
```

- **`console`** — 在 iOS 上，Lynx 运行时（JSC）会注入一个独立于 `globalThis.console` 的 `console` 对象。不在构建时替换这个标识符的话，`initLogMonitor()` 打的补丁在 iOS 上不会生效。
- **`fetch`** — 视构建配置而定，不替换成 `lynx.fetch` 的话，网络请求可能不会被记录。

### 1. 初始化监视器

在应用入口调用这些监视函数。这段初始化必须在 `LynxConsole` 组件渲染**之前**执行。

```typescript
import {
  initLogMonitor,
  initMainThreadConsole,
  initNetworkMonitor,
  initPerformanceMonitor,
} from "lynx-console/setup";

initLogMonitor();
initMainThreadConsole();
initNetworkMonitor();
initPerformanceMonitor();
```

> **注意：** 主线程控制台依赖日志监视器，所以 `initMainThreadConsole()` 必须在 `initLogMonitor()` 之后调用。

### 2. 渲染组件

```tsx
import LynxConsole from "lynx-console";

function App() {
  return (
    <view>
      {/* 你的应用内容 */}
      <LynxConsole theme="light" safeAreaInsetBottom="34px" />
    </view>
  );
}
```

```tsx
const LynxConsole = lazy(() => import("lynx-console"));

function App() {
  return (
    <view>
      {/* 你的应用内容 */}
      <Suspense>
        <LynxConsole theme="light" safeAreaInsetBottom="34px" />
      </Suspense>
    </view>
  );
}
```

### 添加自定义标签页

可以用 `customTabs` prop 把自己的标签页加进控制台。

```tsx
import LynxConsole, { type CustomTab } from "lynx-console";

const customTabs: CustomTab[] = [
  {
    key: "debug",
    label: "Debug",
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

### 用标签页筛选

控制台顶部的标签页同一时间只能选中一个。`All` 显示全部，点另一个标签页会切换过去。选中的标签页会显示其中的条数，例如 `Log (12)`。
选中 `Log` 时会出现日志级别标签（`LOG` `INFO` `WARN` `ERROR`）；选中 `Network` 时，会切换到带匹配跳转的网络专用界面。点击图表按钮，可以用瀑布图查看最初 3 秒内的请求，慢请求和依次串行的请求（蓝色）一目了然。
点放大镜打开搜索框。搜索框不仅看打印出来的文本，也会搜索网络请求的 URL、请求头和请求 / 响应体，命中的网络行会展开到匹配所在的区块。
向上滚动阅读时，列表不会再跟着新日志往下走，并显示一个带新增条数（`3 new`）的箭头按钮。
在底部输入框里运行的代码会先于结果记录到日志中。

### 把控制台日志筛进一个标签页

带 `filter` 的标签页会成为筛选标签页，只显示匹配的条目。

```tsx
const customTabs: CustomTab[] = [
  { key: "track", label: "Track", filter: "track" }, // 字符串：打印出来的文本包含它就匹配
  { key: "errors", label: "Errors", filter: (entry) => entry.level === "error" },
];

console.log("%ctrack%c screen_view", "color:#db2777;font-weight:bold", "", { screen: "home" }); // 打开 Track 标签页后就能看到
```

想自己绘制每一条，传 `renderEntry`，它在只选中该标签页时生效。

### 在 Lynx DevTool 里查看

Lynx DevTool 没有 Network 面板。要让 AI agent 通过 DevTool MCP 查看请求记录，执行下面的代码：

```js
globalThis.__LYNX_CONSOLE__.state.networks
```

### 调整保留数量

控制台只保留最近 500 条日志和最近 200 个网络请求，超出时先丢弃最旧的。可以用 `maxLogs` 和 `maxNetworks` 修改。无论数量多少，请求和响应正文合计最多保留 2,000,000 个字符。

```typescript
initLogMonitor({ maxLogs: 300 });
initNetworkMonitor({ maxNetworks: 100 });
```

### 用 ref 控制

通过 `LynxConsoleHandle` 可以用代码开关控制台。

```tsx
import { type LynxConsoleHandle } from "lynx-console";
import { useRef } from "@lynx-js/react";

const LynxConsole = lazy(() => import("lynx-console"));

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

也可以和返回键的处理逻辑结合，让用户按返回键时关掉控制台。

## API

### `LynxConsole` Props

| Prop                  | 类型                | 默认值      | 说明                             |
| --------------------- | ------------------- | ----------- | -------------------------------- |
| `theme`               | `"light" \| "dark"` | `"light"`   | 控制台 UI 主题                   |
| `safeAreaInsetBottom` | `string`            | `"50px"`    | 底部安全区域内边距               |
| `safeAreaInsetTop`    | `string`            | `"24px"`    | 顶部安全区域内边距（仅侧边面板）        |
| `customTabs`          | `CustomTab[]`       | `undefined` | 要在控制台里额外显示的自定义标签页 |
| `showDataTab`         | `boolean`           | `true`      | 是否显示内置的 `Data` 标签页（init data、`lynx.__globalProps` 和 `SystemInfo`） |
| `useOverlay`          | `boolean`           | `false`     | 在 Lynx `<overlay>` 中打开面板（宿主需注册 `overlay`） |
| `onCopy`              | `(text: string) => void` | `undefined` | 点击复制按钮时接收对应的文本。只有传入这个值，复制按钮才会显示 |
| `initialPosition`     | `{ top?: number; left?: number; right?: number; bottom?: number }` | `{ right: 16, bottom: 84 }` | 悬浮按钮的初始位置（px）。四个方向互相独立，所以可以吸附到任意一个角（例如 `{ top: 50, left: 16 }`）。同时设置 `top`/`bottom`（或 `left`/`right`）时，`top`/`left` 生效。用户拖动过按钮之后，保存下来的位置优先。 |

### `CustomTab`

| 属性            | 类型              | 说明                   |
| --------------- | ----------------- | ---------------------- |
| `key`           | `string`          | 标签页的唯一标识       |
| `label`         | `string`          | 标签页的文字           |
| `renderContent` | `() => ReactNode` | 内容标签页：渲染标签页内容的函数 |
| `filter`        | `string \| RegExp \| (entry: LogEntry) => boolean` | 筛选标签页：只显示匹配的控制台条目 |
| `renderEntry`   | `(entry: LogEntry) => ReactNode` | 筛选标签页，可选：只选中该标签页时渲染一条匹配的条目 |

### `LynxConsoleHandle`

| 方法       | 说明                     |
| ---------- | ------------------------ |
| `open()`   | 打开控制台               |
| `close()`  | 关闭控制台               |
| `isOpen()` | 返回控制台是否处于打开状态 |

### 监视器初始化函数

| 函数                       | 说明                                    |
| -------------------------- | --------------------------------------- |
| `initLogMonitor()`         | 捕获 `console.log`、`console.error` 等  |
| `initMainThreadConsole()`  | 捕获主线程的控制台输出                  |
| `initNetworkMonitor()`     | 拦截并记录 `fetch` 请求                 |
| `initPerformanceMonitor()` | 收集性能指标                            |
