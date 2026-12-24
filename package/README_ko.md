[English](https://github.com/daangn/lynx-console/blob/main/package/README.md) | 한국어 | [简体中文](https://github.com/daangn/lynx-console/blob/main/package/README_zh.md)

# lynx-console

Lynx 앱에 내장할 수 있는 인앱 개발자 콘솔이에요. 콘솔 로그, 네트워크 요청, 성능 지표를 실시간으로 확인할 수 있어요.

📖 **[문서 사이트](https://lynx-console.pages.dev/ko/)** — 가이드, API 레퍼런스, 그리고 브라우저에서 바로 돌려보는 라이브 데모가 있어요.

## 데모

**[lynx-console.pages.dev](https://lynx-console.pages.dev/ko/)** 홈에 Lynx Web Platform 위에서 돌아가는 예제가 임베드돼 있어서, 브라우저에서 바로 써볼 수 있어요.

https://github.com/user-attachments/assets/13e82bd4-83d7-4e52-ba72-a72b59a8cb29

<img width="492" height="492" alt="lynxconsoleqrcodefullscreen" src="https://github.com/user-attachments/assets/ca735109-c531-44ce-bf81-3a61a61ac2e4" />

[Lynx Explorer](https://lynxjs.org/guide/start/quick-start.html#via-lynx-explorer-app) 앱으로 위 QR코드를 스캔해서 데모를 실행해볼 수 있어요.

## 기능

- **콘솔 로그** — `console.log`, `console.error` 등의 출력을 실시간으로 확인해요. 
레벨 필터, 키워드 검색, 로그 지우기, 내장 REPL 기능을 지원해요
- **메인 스레드 콘솔** — 백그라운드 스레드 로그와 함께 메인 스레드의 로그도 캡처해요

https://github.com/user-attachments/assets/539fe31a-aca4-468d-b673-3b070b21cd08

- **네트워크 모니터** — `fetch` 요청의 메서드, 상태 코드, 헤더, 요청 바디, 응답을 확인할 수 있어요

https://github.com/user-attachments/assets/edda4778-ab8d-4cb9-a3c5-bd8c42c81bde

- **성능 모니터** — FCP(First Contentful Paint) 등 성능 지표를 추적하고, 기록된 모든 단계의 타임라인과 원시 엔트리 데이터를 보여줘요

https://github.com/user-attachments/assets/d231bdf5-71bb-483f-9bdb-5843279c1308

- **플로팅 버튼** — 최신 FCP 수치를 표시하며, 탭하면 콘솔을 열고, 길게 눌러 드래그하면 위치를 이동할 수 있어요
- **크기 조절 패널** — 핸들을 드래그해 크기를 조절해요. 바텀시트는 높이(200–700px), 사이드 패널은 너비(280–720px)를 조절하고 바깥쪽으로 밀면 닫혀요. 터치와 web 의 마우스 둘 다 돼요
- **화면에 맞는 레이아웃** — 세로가 긴 화면에서는 바텀시트로, LynxView 가 가로로 더 넓으면(펼친 폴더블 · 태블릿 · 가로 모드) 오른쪽 사이드 패널로 열려요
- **탭 자동 숨김** — 초기화된 모니터의 탭만 표시되고, 초기화하지 않은 모니터의 탭은 표시되지 않아요
- **필터 탭** — 탭을 켜서 그 탭의 항목만 볼 수 있어요. 다른 탭을 누르면 바로 바뀌고, 아무것도 안 켜면 전부 보이고, 켜진 탭을 다시 누르면 꺼져요
- **커스텀 탭** — `customTabs` prop으로 직접 만든 탭을 추가하거나, `filter`를 줘서 보고 싶은 콘솔 로그만 모아 볼 수 있어요
- **Lynx DevTool 연동** — 네트워크 요청과 성능 기록을 `globalThis.__LYNX_CONSOLE__.state`에 둬서, Network 패널이 없는 Lynx DevTool 콘솔에서도 바로 꺼내 볼 수 있어요.
- **라이트/다크 모드** 를 지원해요

## 설치

```bash
yarn add lynx-console
```

### Peer Dependencies

```bash
yarn add @lynx-js/react @lynx-js/types
yarn add -D @types/react
```

## 사용법

### 0. 빌드 설정 (필수)

`rsbuild.config.ts`에 다음을 추가해요. Rspeedy를 쓰고 있다면 `lynx.config.ts`에 넣어요:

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

- **`console`** — iOS에서는 Lynx 런타임(JSC)이 `globalThis.console`과는 별개의 `console` 객체를 주입해요. 빌드 타임에 치환하지 않으면 `initLogMonitor()`가 패치한 내용이 iOS에서는 적용되지 않아요.
- **`fetch`** — 빌드 설정에 따라 `lynx.fetch`로 주입하지 않으면 네트워크 로깅이 되지 않을 수 있어요.

### 1. 모니터 초기화

앱 진입점에서 모니터링 함수를 호출해요. 이 설정은 `LynxConsole` 컴포넌트보다 **먼저** 실행되어야 해요.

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

> **주의:** `initMainThreadConsole()`은 로그 모니터에 의존하기 때문에, 반드시 `initLogMonitor()` 이후에 호출해야 해요.

### 2. 컴포넌트 렌더링

```tsx
import LynxConsole from "lynx-console";

function App() {
  return (
    <view>
      {/* 앱 콘텐츠 */}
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
      {/* 앱 콘텐츠 */}
      <Suspense>
        <LynxConsole theme="light" safeAreaInsetBottom="34px" />
      </Suspense>
    </view>
  );
}
```

### 커스텀 탭 추가하기

`customTabs` prop을 사용해 콘솔에 직접 만든 탭을 추가할 수 있어요.

```tsx
import LynxConsole, { type CustomTab } from "lynx-console";

const customTabs: CustomTab[] = [
  {
    key: "debug",
    label: "Debug",
    renderContent: () => <text>커스텀 디버그 콘텐츠</text>,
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

### 탭으로 걸러 보기

콘솔 위쪽 탭은 한 번에 하나만 선택돼요. `All`은 전부 보여주고, 다른 탭을 누르면 그 탭으로 바뀌어요. 선택한 탭에는 `Log (12)`처럼 그 탭에 든 로그 수가 보여요.
`Log`를 고르면 레벨 칩(`LOG` `INFO` `WARN` `ERROR`)이 나오고, `Network`를 고르면 매치 순회가 되는 네트워크 전용 화면으로 바뀌어요. 차트 버튼을 누르면 처음 3초 동안의 요청이 워터폴 차트로 보여서, 느린 요청과 줄줄이 이어진 요청(파란색)을 찾기 쉬워요.
돋보기를 누르면 검색창이 열려요. 검색창은 찍힌 텍스트뿐 아니라 네트워크 요청의 URL · 헤더 · 본문까지 훑고, 걸린 네트워크 줄은 매치가 있는 섹션이 펼쳐진 채로 강조돼요.
위로 올려 읽는 동안에는 새 로그를 따라 내려가지 않고, 그동안 쌓인 개수(`3 new`)가 적힌 화살표 버튼을 보여줘요.
아래 입력창에서 실행한 코드는 결과보다 먼저 로그에 남아요.

### 콘솔 로그를 골라 탭으로 보기

`filter`를 준 탭은 조건에 맞는 로그만 모아 보여주는 필터 탭이 돼요.

```tsx
const customTabs: CustomTab[] = [
  { key: "track", label: "Track", filter: "track" }, // 문자열: 찍힌 텍스트에 포함되면 매칭
  { key: "errors", label: "Errors", filter: (entry) => entry.level === "error" },
];

console.log("%ctrack%c screen_view", "color:#db2777;font-weight:bold", "", { screen: "home" }); // Track 탭을 켜면 보여요
```

한 줄을 직접 그리고 싶으면 `renderEntry`를 줘요. 그 탭만 단독으로 켰을 때 쓰여요.

### Lynx DevTool에서 보기

Lynx DevTool에는 Network 패널이 없어요. AI 에이전트가 DevTool MCP로 요청 기록을 보게 하려면 아래 코드를 실행해요.

```js
globalThis.__LYNX_CONSOLE__.state.networks
```

### 보관 개수 조정하기

콘솔은 로그를 최근 500개, 네트워크 요청을 최근 200개까지만 남기고 오래된 것부터 버려요. `maxLogs`와 `maxNetworks`로 바꿀 수 있어요. 요청 · 응답 본문은 개수와 상관없이 합쳐서 2,000,000자까지만 남겨요.

```typescript
initLogMonitor({ maxLogs: 300 });
initNetworkMonitor({ maxNetworks: 100 });
```

### ref로 제어하기

`LynxConsoleHandle`을 통해 프로그래밍 방식으로 콘솔을 열고 닫을 수 있어요.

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

back press 핸들러와 연동해서 뒤로 가기 버튼을 눌렀을 때 콘솔을 닫을 수도 있어요.

## API

### `LynxConsole` Props

| 속성                  | 타입                | 기본값      | 설명                         |
| --------------------- | ------------------- | ----------- | ---------------------------- |
| `theme`               | `"light" \| "dark"` | `"light"`   | 콘솔 UI 테마                 |
| `safeAreaInsetBottom` | `string`            | `"50px"`    | 하단 Safe Area 여백          |
| `safeAreaInsetTop`    | `string`            | `"24px"`    | 상단 Safe Area 여백 (사이드 패널일 때만) |
| `customTabs`          | `CustomTab[]`       | `undefined` | 콘솔에 추가할 커스텀 탭 목록 |
| `showDataTab`         | `boolean`           | `true`      | init data, `lynx.__globalProps`, `SystemInfo`를 보여주는 기본 `Data` 탭 표시 여부 |
| `useOverlay`          | `boolean`           | `false`     | 패널을 Lynx `<overlay>` 안에 열어요 (호스트에 `overlay` 등록 필요) |
| `onCopy`              | `(text: string) => void` | `undefined` | 복사 버튼을 누르면 그 텍스트를 받아요. 이 값을 줘야 복사 버튼이 보여요 |
| `initialPosition`     | `{ top?: number; left?: number; right?: number; bottom?: number }` | `{ right: 16, bottom: 84 }` | 플로팅 버튼의 초기 위치(px). 네 방향 중 명시한 값만 적용되어 원하는 모서리에 붙일 수 있어요(예: `{ top: 50, left: 16 }`). `top`/`bottom` 또는 `left`/`right`가 둘 다 들어오면 `top`/`left`가 이겨요. 사용자가 한번 드래그하면 그 위치가 저장되어 우선해요. |

### `CustomTab`

| 속성            | 타입              | 설명                        |
| --------------- | ----------------- | --------------------------- |
| `key`           | `string`          | 탭의 고유 식별자            |
| `label`         | `string`          | 탭 레이블 텍스트            |
| `renderContent` | `() => ReactNode` | 콘텐츠 탭: 탭 콘텐츠를 렌더링하는 함수 |
| `filter`        | `string \| RegExp \| (entry: LogEntry) => boolean` | 필터 탭: 조건에 맞는 콘솔 로그만 보여줘요 |
| `renderEntry`   | `(entry: LogEntry) => ReactNode` | 필터 탭 선택 항목: 그 탭만 단독으로 켰을 때 매칭된 로그 한 줄을 그려요 |

### `LynxConsoleHandle`

| 메서드     | 설명                        |
| ---------- | --------------------------- |
| `open()`   | 콘솔을 열어요               |
| `close()`  | 콘솔을 닫아요               |
| `isOpen()` | 콘솔이 열려 있는지 확인해요 |

### 모니터 초기화 함수

| 함수                       | 설명                                         |
| -------------------------- | -------------------------------------------- |
| `initLogMonitor()`         | `console.log`, `console.error` 등을 캡처해요 |
| `initMainThreadConsole()`  | 메인 스레드의 콘솔 출력을 캡처해요           |
| `initNetworkMonitor()`     | `fetch` 요청을 가로채서 기록해요             |
| `initPerformanceMonitor()` | 성능 지표를 수집해요                         |
