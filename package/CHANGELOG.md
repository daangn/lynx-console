# lynx-console

## 0.18.1

### Patch Changes

- 9000a29: Rename the internal color tokens to common names such as `muted`, `subtle` and `border`. Color values are unchanged.

## 0.18.0

### Minor Changes

- 979aeff: Add a waterfall chart to the Network tab.

  - The new chart button in the toolbar switches between the list and the chart, which looks like Timeline in the Perf tab.
  - The chart covers the first 3 seconds after the first request. Blue bars are sequential requests, each started right after the one before it ended, that led to the last response, red ones failed, and a bar that goes past 3 seconds ends with a `//` mark.
  - Tapping a row in the chart cuts the chart below that row and opens the request there.
  - In the list, status codes are gray unless the request failed, durations of 1 second or more are bold, and paths line up.

### Patch Changes

- 670deec: Remove duplicate styles. Shared layout classes and a text style helper replace repeated CSS and inline styles, with no visual change.

## 0.17.0

### Minor Changes

- 6c61df3: Add a built-in `Data` tab that shows init data, `lynx.__globalProps` and `SystemInfo`. Hide it with `showDataTab={false}`.
- fca5a00: Redesign the console panel.

  - The tab bar is now a segmented control with an explicit `All` segment. Tapping the selected tab no longer turns it off; pick `All` to see everything. The selected tab shows its entry count, and the bar scrolls when the tabs don't fit.
  - The level dropdown is replaced with level chips, and the search bar with a search field that expands from a magnifier button.
  - Code run from the REPL is now logged before its result, so it reaches `console.log` as an extra entry.
  - The jump-to-bottom button only appears when the list is scrolled away from the bottom.
  - The default floating button is a single capsule that inverts with the theme.
  - Text glyphs are replaced with Lucide icons, and the built-in `%c` chips follow the dark theme.

- 84508ba: Redesign the log and network rows.

  - Logs take one line: the message first, then the local time. Only `info`, `warn` and `error` carry an icon.
  - Collapsed objects show a preview such as `{user: 'alice', id: 1}`, and search matches it. Opened objects are a tree whose nested values open one by one.
  - Network requests take one line with status, method, path, duration and start time. The detail starts with the full URL and the response, and JSON bodies use the same tree.
  - Times are shown in the local time zone instead of UTC.
  - The search and clear buttons float over the list, so the list gets more room.
  - The initialization logs start with a plain `[LynxConsole]` instead of a green tag.
  - The Network tab follows new requests and shows a jump-to-bottom button, like the Log tab. It stays in place while a request is open or a search is on.

- 1f70b88: Improve what the monitors capture.

  - `fetch` now returns the response as soon as it arrives. The network monitor reads the body from a copy afterwards, so the Network tab fills in the response body a moment later instead of holding the page's response until the body was read.
  - `console.debug` is captured on both threads and shows up as a `DEBUG` level.
  - Search now looks inside logged objects, so `console.log("user", { profile: { id: 123 } })` matches `123`. The row opens down to the matching value and highlights it. Custom tab filters still match printed text only.
  - The request body of `fetch(new Request(...))` is recorded. Binary bodies are replaced with a note, and a plain object passed as the body shows its contents next to `[object Object]`, which is what is actually sent.
  - While the console is open, bursts of logs, requests and performance entries are drawn in batches of 50ms instead of one render per entry. Rows already in the log list are not rendered again when a new log arrives.
  - Network search now scrolls to the match itself. Moving through matches inside a long body used to leave the view at the top of the body.

- 0fb3147: Add the `onCopy` prop.

  - Network entries get a `cURL` button and body `Copy` buttons that pass the text to the host app, which writes it to the clipboard. Lynx has no clipboard API, so the buttons only show when `onCopy` is set.
  - The `Print to console` button on network bodies is removed. `Copy` takes its place when `onCopy` is set.

- 5899d81: Redesign the Perf tab.

  - Entries take one line: the name, the headline metric (FCP, FMP or FSP) or the duration, and the time.
  - An opened entry uses the same layout as a network request, with Timeline, Details and Raw tabs.
  - Timeline draws every timing in the entry along a time scale: engine stages, the background thread, the framework and the host platform. Time that no stage covers is marked as `Not measured`.
  - Raw shows the entry as a tree, with a Copy button when `onCopy` is set.
  - Lazy bundles are recorded too, with their download and decode time, size and load result.
  - The jump-to-bottom button no longer stays at the bottom of the list on iOS after a tall row is opened.

## 0.16.0

### Minor Changes

- c60c69c: Raise the per-body limit, cap the total size of stored network bodies, and make the entry caps configurable.

  - Request / response bodies are now stored up to 200,000 chars (was 50,000), so typical large JSON responses such as feed pages are kept whole and stay pretty-printed. Streaming responses keep the latest 200,000 chars.
  - All request and response bodies in the Network tab share a 2,000,000-char budget. When it is exceeded, the oldest entries are dropped first, on top of the 200-entry cap. The newest entry is always kept.
  - Add `maxLogs` to `initLogMonitor()` and `maxNetworks` to `initNetworkMonitor()` to change how many logs (default 500) and network requests (default 200) are kept. Invalid values (non-numbers, below 1) fall back to the defaults.

- 7fc1807: Stop printing network and performance records to the console, and remove the `console` option.

  - `initNetworkMonitor()` and `initPerformanceMonitor()` no longer print a summary line plus the entry for every request and performance entry. Lynx's `console.*` turns its arguments into strings even without DevTool attached, so each request cost an allocation as large as its bodies, and the DevTool inspector or Sentry console breadcrumbs could keep the entries alive.
  - The `console` option and the `MonitorConsoleOptions` type are removed. Remove the `console` key from the options you pass to `initNetworkMonitor()` / `initPerformanceMonitor()`; keep `maxNetworks` if you set it.
  - To inspect requests from Lynx DevTool, read `globalThis.__LYNX_CONSOLE__.state.networks` (and `performances`) in the DevTool console. The in-app Log tab still shows network and performance rows as before.

### Patch Changes

- cf077e8: Build `dist` with an ES2020 target so syntax PrimJS (the Lynx JS engine) can't parse, such as `??=`, `||=` and `static {}`, is lowered. The current output is unchanged.
- 265c120: Drop the `devalue` dependency used to serialize main-thread console args, and replace it with a small in-repo encoder and decoder to cut bundle size (main thread about 6.7 KB → 1.9 KB, background about 4.5 KB → 1.6 KB, minified). Apps no longer need to add `devalue` to `source.include`.

  Values logged on the main thread now show up more faithfully:

  - `Error` comes back as a real `Error`, keeping built-in types such as `TypeError`, `name`, `message`, `stack`, `cause` and own fields.
  - Class instances keep their fields and class name (`Foo`).
  - Functions show as `ƒ name()`.
  - `undefined`, `NaN`, `Infinity`, `-0`, BigInt, `Date`, `RegExp`, `Map`, `Set` and sparse arrays are preserved, and circular references show as `[Circular]`.
  - Encoding stops at 10 levels deep and 5000 values per console call, so logging a large object doesn't stall the main thread. Values past the limit show as `[Object]`, `[Array(3)]` or `… 12 more`.

## 0.15.1

### Patch Changes

- 5aadd33: Cap the data the console holds, so memory no longer keeps growing over a long session.

  - Keep only the latest 500 logs and the latest 200 Network / Performance entries, dropping the oldest first.
  - Store request / response bodies up to 50,000 chars and append `… [truncated: body exceeded the 50000-char limit, showing the first 50000 chars]` to longer ones. Streaming responses (SSE, etc.) keep only the latest 50,000 chars, so the latest events stay visible on long-lived connections, and get a `[truncated: stream exceeded the 50000-char limit, showing the latest 50000 chars]` prefix. Streams of requests that are gone from the Network tab are no longer recorded.
  - Print Network / Performance summary lines to the DevTool console only, and stop pushing them into the log list (`state.logs`). The panel already renders these rows from the Network / Performance records, so nothing changes on screen and the duplicated data is gone. `logs` from `useConsole()` now contains only `console` logs.
  - Store response bodies raw, and pretty-print JSON only when rendering or searching. `responseBody` from `useNetwork()` is now the raw, non-indented body.
  - JSON bodies are shown in standard JSON format (quoted keys). Only responses with a JSON Content-Type are pretty-printed. JSON truncated at 50,000 chars can't be parsed, so it is shown raw.
  - Clearing the Network tab before a response arrives no longer logs a `Cannot update network entry` error. Such requests still print their log to the DevTool console when they finish.

- 6789c09: README 의 빌드 설정 안내를 Rsbuild(`rsbuild.config.ts`) 기준으로 바꿨어요. 예제 앱은 Rspeedy 대신 Rsbuild 2 + `pluginReactLynx` 로 빌드해요.

## 0.15.0

### Minor Changes

- 7088753: SSE(`text/event-stream`)와 Lynx 스트리밍 응답(`enableFetchAPIStandardStreaming`)도 Network 탭에 남겨요. 본문을 clone 해서 미리 읽지 않고, 페이지가 읽는 만큼 chunk 단위로 본문을 갱신해요

## 0.14.0

### Minor Changes

- 9e41cc4: `useOverlay` 옵션을 켜면 콘솔 시트를 Lynx `<overlay>` 안에 열어요

## 0.13.0

### Minor Changes

- 056d9fc: Console tabs are now single-select. Tapping another tab switches to it without turning off the active one first; tapping the active tab again turns it off and shows everything. Turning on a content tab turns off the filter tab.

## 0.12.0

### Minor Changes

- f2e7c67: Add renderFloatingButton to replace or hide the default floating button, with open and isOpen render props.

  Pass false to render the default button when conditionally customizing it.

  Expose useFloatingButtonDrag with position, drag/overlay handlers, and child stopDragHandlers for custom buttons.

  Custom drag hooks inherit LynxConsole initialPosition unless explicitly overridden.

### Patch Changes

- 570c5da: Remove the direct @types/react peer requirement and unused React development dependency, and allow @lynx-js/types >=3.6.0 including 4.1 and later.

## 0.11.0

### Minor Changes

- 7f55d7e: 위로 스크롤하거나 드래그하면 자동 따라가기를 멈추고, 맨 아래 이동 버튼으로 다시 시작할 수 있어요. 연속 로그 중에도 잠금을 유지하고, 잠금 시점의 전체 항목 ID를 기준으로 새 로그를 집계해 필터 변경으로 나타난 기존 항목은 제외해요.
- 6365df6: 탭을 다중 선택 필터로 바꿨어요. 여러 탭을 동시에 켜서 합집합으로 보고, 아무것도 안 켜면 전부 보여줘요.

  - 좌우 스와이프로 탭을 넘기던 구조를 없애고, 한 목록에 탭별 필터를 겹쳐 쓰는 방식으로 바꿨어요
  - `Log`를 켰을 때만 레벨 드롭다운(`Filter ▼`)을 보여줘요
  - 레벨 필터는 일반 로그에만 적용해서, 함께 선택한 Network·Perf 항목은 유지해요.
  - `Network`만 단독으로 켜면 매치 순회가 되는 네트워크 전용 화면으로 바뀌어요
  - 검색어를 통합 리스트와 네트워크 화면이 같이 써요. 검색이 네트워크 요청의 URL · 헤더 · 본문까지 훑고, 걸린 줄은 매치가 있는 섹션이 펼쳐진 채로 강조돼요
  - 코드 실행 줄(`enter code...`)이 어떤 탭에서도 늘 보여요
  - 네트워크 화면의 개수 표시를 통합 리스트와 같은 자리 · 같은 형식으로 맞췄어요
  - 🗑 버튼이 로그 · 네트워크 · 성능 기록을 한 번에 지워요
  - 통합 목록은 실제 모니터 수집 데이터를 사용해요. `console: false`여도 네트워크·성능 기록을 표시하고, 콘솔 출력 요약과 중복되지 않아요. 진행 중인 요청도 완료 상태로 갱신돼요.

### Patch Changes

- 455c569: Require devalue 5.9.2 or later to include fixes for deserialization denial-of-service vulnerabilities.

## 0.10.0

### Minor Changes

- 3b73297: LynxView 의 가로가 세로보다 넓으면(펼친 폴더블 · 태블릿 · 가로 모드) 콘솔을 바텀시트 대신 오른쪽 사이드 패널로 열어요. 왼쪽 핸들로 너비를 조절하고 오른쪽으로 밀어 닫아요. 사이드 패널의 상단 여백은 `safeAreaInsetTop`(기본 `"24px"`) 으로 조절해요.
  핸들 드래그는 web 에서도 마우스로 동작해요. 사이드 패널의 너비와 바텀시트의 높이 모두 조절돼요.
- aeda056: 네트워크 요청과 성능 엔트리를 `%c`로 꾸민 요약 한 줄과 엔트리 객체로 콘솔에도 찍어요 (Lynx DevTool에서 보려고요). `initNetworkMonitor({ console: "plain" })`이면 스타일 없는 텍스트로, `false`면 안 찍어요.
  Log 탭에서는 이 로그들이 Network · Perf 탭 항목과 같은 UI로 그려져요.
  커스텀 탭에 `filter`를 주면 조건에 맞는 콘솔 로그만 모아 보여줘요. `renderEntry`로 한 줄을 직접 그릴 수도 있고, `isNetworkLog` · `isPerformanceLog`로 모니터 로그만 고를 수 있어요.
  바텀시트의 "Lynx Console" 제목을 없앴어요.

### Patch Changes

- b2aba5a: README 중국어(간체) 번역을 추가하고, 세 README 의 언어 전환 줄을 맞췄어요
- f04b6a9: web에서 플로팅 버튼 드래그 지원

  데스크톱 브라우저는 touch 이벤트를 만들지 않아 `catchtouchstart/move/end`에만 의존하던 드래그가 web에서 아예 시작되지 않던 문제를 고쳤어요. 네이티브 touch 경로는 그대로예요.

  - web에서 `mousedown/mousemove/mouseup`으로 동일한 드래그 상태 머신을 구동 (`useDrag`)
  - 커서가 버튼 밖으로 벗어나도 포인터를 계속 추적하도록, 누르고 있는 동안만 전체 화면 오버레이를 렌더 (`FloatingButton`)
  - web의 touch 이벤트는 네이티브와 달리 `detail.x/y`가 없어 `changedTouches` 좌표를 사용하도록 변경 (`useDrag`)
  - 드래그 직후 이어지는 `click`으로 콘솔이 열리지 않도록 기존 `recentDrag` 가드를 마우스 경로에도 적용, `touchend`와 `bindtap`이 탭을 중복 처리하지 않도록 정리 (`useDrag`)
  - reload 버튼을 누를 때 드래그가 시작되지 않도록 web에서 `mousedown`도 차단 (`FloatingButton`)

## 0.9.0

### Minor Changes

- 305cc1e: Lynx Web Platform 지원

  `@lynx-js/web-core` 기반 web 환경에서도 콘솔이 동작하도록 플랫폼 분기를 추가했어요. 분기는 `SystemInfo.platform === "web"` 런타임 체크로 통일했고, 네이티브 동작 경로는 그대로예요.

  - web의 `lynx.fetch`는 `LynxFetchModule`이 없어 동작하지 않으므로 worker의 `globalThis.fetch`를 원본으로 사용하도록 개선 (`setupNetworkMonitor`)
  - web `x-list`가 리렌더마다 가로 스크롤을 리셋해 탭이 첫 번째로 돌아가던 문제를 `display` 토글 방식으로 대체 (`Tabs`)
  - web에서 `requestAnimationFrame` 콜백이 유실되면 바텀시트가 열림 애니메이션 시작 상태에 갇히던 문제에 `setTimeout` 폴백 추가 (`BottomSheet`)
  - 데스크톱 마우스 클릭으로도 콘솔이 열리도록 web 전용 `tap` 폴백 추가 (`useDrag`)
  - 열린 콘솔이 플로팅 버튼을 가리도록 `z-index` 조정 (`FloatingButton.css`)
  - web에서 `keyboardstatuschanged` 리스너 등록 시 존재하지 않는 네이티브 모듈을 호출해 패널 마운트가 실패하던 문제 우회 (`useKeyboardHeight`)
  - web lynx-core가 미구현 API 호출 시 찍는 `NYI: ...` 노이즈 로그를 로그 목록에서 제외 (`setupLogMonitor`, `_setupMainThreadConsole`)
  - web에서 performance entry가 전달되지 않을 때 플로팅 버튼의 FCP 표시를 숨김 (`index`)

### Patch Changes

- 026758c: fix: `+json` 접미사 Content-Type(application/graphql-response+json 등) 응답 본문이 Network 탭에 표시되지 않던 문제 수정

## 0.8.0

### Minor Changes

- 0402f09: Lynx 엔진 3.9까지 지원

  - `@lynx-js/types` 3.6~3.9 전 버전에서 타입체크 통과 확인, devDependency를 `^3.9.0`으로 업데이트
  - Lynx 3.7+에서 FCP 지표가 `pipeline`(`loadBundle`/`reloadBundle`) 엔트리에 실려오는 변경 대응 — deprecated된 `metric`(`fcp`) 엔트리와 새 방식 모두에서 FCP를 추출하도록 개선 (`useLatestFcp`, `PerformancePanel`)
  - 존재하지 않는 `colors.fg.accent` 토큰 참조로 typecheck가 실패하던 문제 수정 (`NetworkDetailSection`)

## 0.7.2

### Patch Changes

- abccecb: fix: widen `@lynx-js/react` peer dependency range to `>=0.110.0 <1.0.0`

  In semver, a caret range on a `0.x` version only allows patch updates within the same minor (`^0.110.0` means `>=0.110.0 <0.111.0`), so projects using newer minors like `0.117.x` were getting incorrect peer dependency warnings.

## 0.7.1

### Patch Changes

- ef19145: Make the floating button draggable instantly instead of requiring a long press. This matches vConsole's drag behavior and avoids triggering the native long-press action sheet. Dragging now starts as soon as the finger moves past the threshold; a plain tap still opens the console.

## 0.7.0

### Minor Changes

- 9f59a09: Add search to the Network panel. The search box matches against the request URL, request/response headers, and request/response bodies. Matching requests auto-expand to the tab that contains the hit, the matched text is highlighted, and the list scrolls to the match. Use the ▲/▼ buttons (or Enter) to jump between matches. Request/response headers are collapsed by default and expand on tap or when a match is inside them.

### Patch Changes

- 7652d76: Add a log button to the request/response body section in the Network panel. Tapping it prints the body to console.log, useful for copying body content via Lynx DevTool in environments where clipboard access is unavailable.

## 0.6.1

### Patch Changes

- d3a124a: `LynxConsole`에서 `usePerformance`로 전체 `performances` 배열을 컴포넌트 상태에 복사해 들고 있던 패턴을, FCP만 구독하는 `useLatestFcp` 훅으로 분리.

  - 불필요한 컴포넌트 상태 제거 — `performances` 원본은 `__LYNX_CONSOLE__.state`에 그대로 있어 이중 보관할 필요가 없었음
  - 매 호출마다 새 배열이 들어와 사실상 무효였던 `useMemo` 제거
  - `useState` lazy initializer로 마운트 시점 FCP 값을 첫 렌더에 잡도록 변경 (기존엔 `useEffect` 후에야 채워짐)

- 4eaa62a: `FloatingButton`에서 `consume-slide-event={[[-180, 180]]}` 속성 제거.

  이 속성이 한 군데라도 set되면 iOS는 `UIPanGestureRecognizer`를 LynxView의 root view에 attach해요. 이 root-level recognizer가 UIKit gesture arena에서 list의 `UIScrollView` scroll recognizer와 협상하면서 `shouldBeRequiredToFailByGestureRecognizer: YES` 때문에 list scroll이 매 gesture 시작마다 Lynx pan recognizer의 fail을 기다리게 돼요. 결과적으로 `<list>` 페이지에서 스크롤 시작이 끈적한 느낌을 줘요. (Android는 MotionEvent 인터셉트 방식이라 동일 문제 없음.)

  FloatingButton의 드래그는 `useLongPressDrag`의 long-press 임계로 list scroll과 자연스럽게 구분되므로 이 속성 없이도 동작에 큰 영향 없을 것으로 예상.

- 1409a2a: Add a `fail` handler to the `scrollToPosition` invoke in `LogPanel` to suppress the harmless warning that occurs when an in-progress smooth scroll is interrupted by consecutive logs.

## 0.6.0

### Minor Changes

- c4cb19e: Add `initialPosition` prop to `LynxConsole` so the floating button's initial position can be configured. Accepts any combination of `top`/`left`/`right`/`bottom` in px — only the sides you provide are applied, so the button can be anchored to any corner (e.g. `{ top: 50, left: 16 }`). When both vertical (or both horizontal) sides are set, `top`/`left` win. Defaults to `{ right: 16, bottom: 84 }`. Once the user drags the button, the saved position takes precedence over `initialPosition`.

## 0.5.0

### Minor Changes

- 081666a: Add keyboard avoidance for inputs inside `BottomSheet`. When the on-screen keyboard appears, the sheet expands by the keyboard height (capped at the max) and adds matching bottom padding so `<input>` elements (e.g. search, REPL) stay visible above the keyboard on iOS and Android.

## 0.4.0

### Minor Changes

- d088e07: Support console format specifiers (`%c`, `%s`, `%d`, `%i`, `%f`, `%o`, `%O`, `%%`) in log rendering. `%c` applies inline CSS styles to subsequent text segments, mirroring Chrome DevTools behavior.

## 0.3.1

### Patch Changes

- 8dd20cf: Remove duplicate scrollToBottom call that caused iOS scroll error
- 57962db: fix: main thread에서 Map/Set 등 비-JSON 타입 로깅 시 데이터 손실 수정
- 65adfef: Lower peerDependencies: @lynx-js/react ^0.110.0, @lynx-js/types ^3.6.0
- 2d7384e: Remove `./style.css` export to fix CSS breakage when using dist package in Lynx apps
- 296b3db: Remove unused tokens.json

## 0.3.0

### Minor Changes

- ad9ce9c: update lynx-js version

### Patch Changes

- bbd62f5: refactor style

## 0.2.3

### Patch Changes

- 7ad29cf: fix: tsdown 빌드 설정을 index/setup 엔트리별로 분리하여 lazy loading 시 CSS가 async chunk에 포함되도록 수정

  - setup.mjs에서 불필요한 CSS banner(`import "./index.css"`) 제거
  - PerformancePanel 디버그 버튼 제거

## 0.2.2

### Patch Changes

- 206e58c: CSS 변수(`var()`)를 inline style로 전환하여 Lynx 런타임 호환성 개선

## 0.2.1

### Patch Changes

- 2efcb34: fix: global.css import 누락으로 인한 색상 미적용 문제 수정

## 0.2.0

### Minor Changes

- 701ad51: 커스텀 탭을 지원하고, FadeList의 fade 효과를 제거해요
- 1e4e08e: vanilla-extract 의존성을 제거하고 모든 스타일을 plain CSS로 전환

### Patch Changes

- d5e301f: 사용하지 않는 vanilla-extract webpack plugin 패치 파일 제거
- 6df534e: CSS 변수 prefix를 seed에서 lynx-console로 변경하고 미사용 토큰 제거

## 0.1.1

### Patch Changes

- 55f7e13: fix: list 위에서 FloatingButton 드래그 시 스크롤이 같이 되는 문제 수정
- 1cec832: 패널 버튼 스타일 통일 및 검색 초기화 버튼 추가

  - Network, Performance 패널의 Clear 버튼 사이즈를 Log 패널과 동일하게 축소
  - 버튼 글자색을 진회색(neutralMuted)으로 변경
  - Clear 텍스트를 🗑 아이콘으로 교체
  - 검색어가 있을 때만 표시되는 ✕ 버튼 추가

## 0.1.0

### Minor Changes

- 69f2315: 로그 레벨 필터 드롭다운 추가
- c58fb72: 로그 검색 및 스크롤 fade 효과 추가

### Patch Changes

- 9301716: 드래그 해서 플로팅 위치 변경
- e97f7cb: raise zindex

## 0.0.1

### Patch Changes

- b4b77ef: update readme
