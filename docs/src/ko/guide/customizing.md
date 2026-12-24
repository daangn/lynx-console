---
title: 커스텀 탭과 ref
description: 커스텀 탭, ref 로 열고 닫기, 플로팅 버튼 위치예요.
---

# 커스텀 탭과 ref

## 탭으로 걸러 보기

콘솔 위쪽 탭은 한 번에 하나만 선택돼요. 선택한 탭은 강조되고, `Log (12)`처럼 그 탭에 든 로그 수가 같이 보여요.

- `All`은 전부 보여줘요. 콘솔을 처음 열면 `All`이 선택돼 있어요
- 다른 탭을 누르면 바로 그 탭으로 바뀌어요
- `Log`를 고르면 왼쪽에 레벨 칩(`LOG` `INFO` `WARN` `ERROR`)이 나와요. 칩을 누르면 그 레벨을 숨기거나 다시 보여줘요
- `Network`를 고르면 매치 순회가 되는 네트워크 전용 화면으로 바뀌어요
- 탭이 다 들어가지 않으면 탭 줄을 옆으로 밀 수 있어요

돋보기를 누르면 검색창이 열려요. 검색창은 찍힌 텍스트뿐 아니라 네트워크 요청의 URL · 헤더 · 본문까지 훑어요.
검색에 걸린 네트워크 줄은 매치가 있는 섹션이 펼쳐진 채로 강조돼요. 검색하는 동안에는 `3 / 42`처럼 몇 개가
걸렸는지 보여줘요. 검색어는 네트워크 전용 화면과 같이 써서, 탭을 오가도 유지돼요.

위로 올려 읽는 동안에는 새 로그를 따라 내려가지 않아요. 그동안 쌓인 개수(`3 new`)가 적힌 화살표 버튼이 나오고,
누르면 맨 아래로 가요.

아래 입력창에서 실행한 코드는 결과보다 먼저 로그에 남아서, 어떤 코드의 결과인지 알 수 있어요.

## 탭 추가하기

필요한 디버깅 정보를 콘솔 탭으로 넣을 수 있어요. `renderContent`를 준 탭은 필터 탭 뒤에 놓이고,
누르면 본문을 통째로 그 콘텐츠로 바꿔요.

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

## 콘솔 로그를 골라 탭으로 보기

`filter`를 준 탭은 조건에 맞는 로그만 모아 보여주는 필터 탭이 돼요. `Log` · `Network` · `Perf` 옆에 나란히 놓여서, 다른 탭과 같이 켜거나 단독으로 켤 수 있어요.

```tsx
import LynxConsole, { type CustomTab } from 'lynx-console';

const customTabs: CustomTab[] = [
  // 문자열: 찍힌 텍스트에 포함되면 매칭돼요
  { key: 'track', label: 'Track', filter: 'track' },
  // 정규식: 찍힌 텍스트가 통과하면 매칭돼요
  { key: 'auth', label: 'Auth', filter: /^auth / },
  // 함수: 엔트리마다 직접 판정해요
  { key: 'errors', label: 'Errors', filter: (entry) => entry.level === 'error' },
];

console.log('%ctrack%c screen_view', 'color:#db2777;font-weight:bold', '', { screen: 'home' }); // Track 탭을 켜면 보여요
```

문자열·정규식 필터는 실제로 찍히는 텍스트를 봐요. `%c` 스타일 문자열은 빼고 `%s` · `%d` 서식은 적용한 뒤예요. `%c` 스타일은 탭에서도 그대로 그려지니, 색 칩으로 로그 종류를 표시하기 좋아요.

매칭된 로그는 평소와 같은 모양으로 그려요. 한 줄을 직접 그리고 싶으면 `renderEntry`를 줘요.
`renderEntry`는 그 탭만 단독으로 켰을 때 쓰여요.

```tsx
import { isNetworkLog } from 'lynx-console';

{
  key: 'net',
  label: 'Net',
  filter: isNetworkLog, // 네트워크 행만
  renderEntry: (entry) => <text>{String(entry.args[0])}</text>,
}
```

## 코드에서 콘솔 열고 닫기

`LynxConsoleHandle`로 패널을 직접 열고 닫아요.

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

뒤로가기 핸들러에 `close()`를 연결하면 백 버튼으로 콘솔을 닫아요.

## 버튼 위치

기본값은 `{ right: 16, bottom: 84 }` 이고, 각 변이 따로 동작해요.

```tsx
<LynxConsole initialPosition={{ top: 50, left: 16 }} />
```

사용자가 버튼을 한 번 드래그하면 그 위치가 `initialPosition`보다 우선해요.

## 테마와 세이프 에어리어

```tsx
<LynxConsole theme="dark" safeAreaInsetBottom="34px" />
```

`safeAreaInsetBottom` 기본값은 `"50px"` 이에요.

## 가로가 넓은 화면의 사이드 패널

LynxView의 가로가 세로보다 넓으면 오른쪽에 붙는 사이드 패널로 열려요.

기준은 기기가 아니라 LynxView 예요. 열 때 root 를 재고 `onWindowResize` 를 따라가서, 접거나 회전하면
두 모양 사이를 오가요.

사이드 패널은 화면 맨 위까지 올라오니 콘텐츠에 `safeAreaInsetTop`(기본 `"24px"`) 만큼 여백을 둬요.
호스트의 상태바 높이가 다르면 값을 넘겨요.

```tsx
<LynxConsole safeAreaInsetTop="44px" />
```

## overlay 로 열기

기본으로는 `LynxConsole`을 둔 페이지 안에 `position: fixed`로 그려서, 부모가 쌓임 순서나 잘림을
따로 가지면 가려질 수 있어요. `useOverlay`를 넘기면 Lynx `<overlay>` 안에 열어요. 페이지 위 네이티브
레이어에 뜨고, 안드로이드 뒤로가기로도 닫혀요. overlay 는 화면 전체를 덮어서, 바텀시트와 사이드 패널은
LynxView 가 아니라 기기 화면 비율로 정하고 `safeAreaInsetBottom` 도 화면 맨 아래 기준으로 잡아요.

```tsx
<LynxConsole useOverlay />
```

`<overlay>`는 Lynx Engine 기본 엘리먼트가 아니라 호스트 앱이 등록해야 써요. 등록된 환경에서만 켜요.

## 복사 버튼 연결하기

Lynx에는 클립보드 API가 없어서 콘솔이 직접 복사할 수 없어요. `onCopy`를 넘기면 Network 항목에 복사 버튼이 생기고,
누른 텍스트를 받아요. 앱의 네이티브 모듈로 클립보드에 써요.

```tsx
// MyClipboardModule은 앱이 직접 만든 네이티브 모듈을 가리키는 예시 이름이에요. lynx-console은 이런 모듈을 제공하지 않아요
<LynxConsole onCopy={(text) => NativeModules.MyClipboardModule.setString(text)} />
```

- `cURL` — 요청을 `curl` 명령으로 만들어요. 메서드 · URL · 헤더 · 본문이 들어가요.
- `Copy` — 요청 · 응답 본문을 그대로 줘요.

## 플로팅 버튼 교체하기

### 1. 내 버튼으로 교체하기

`renderFloatingButton`을 전달하면 리로드를 포함한 기본 버튼 전체를 교체해요. 탭 이벤트에 `open`을 연결하면 콘솔이 열려요. `isOpen`으로 패널이 열려 있는지도 알 수 있어요. 모양과 위치는 직접 정해요.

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

### 2. 리로드 버튼과 드래그 추가하기

버튼 컴포넌트 안에서 공개 훅 `useFloatingButtonDrag`를 사용해요. 이동할 영역에는 `dragHandlers`, 리로드처럼 독립적으로 눌러야 하는 버튼에는 `stopDragHandlers`를 펼쳐 넣어요. 터치·마우스 차이를 직접 처리할 필요가 없고, 리로드를 눌렀을 때 콘솔까지 열리는 것도 막아줘요.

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

`dragOverlayHandlers`가 있으면 투명 오버레이도 렌더링해요. 웹에서 마우스가 버튼 밖으로 나가도 드래그를 이어가기 위해 필요해요. 오버레이의 z-index는 페이지 콘텐츠보다 높고 버튼보다 낮게 두세요. 드래그 영역에 `bindtap={open}`을 따로 붙이지 않아요. 훅이 탭도 처리해요.

훅은 `renderFloatingButton` 콜백 안에서 직접 호출하지 말고 `MyFloatingButton` 안에서 호출해요. 훅이 `LynxConsole.initialPosition`을 자동으로 읽어서 `useFloatingButtonDrag({ onTap: open })`만 쓰면 돼요. 훅에 `initialPosition`을 직접 넘기면 그 값이 우선해요. 둘 다 생략하면 `{ right: 16, bottom: 84 }`를 사용해요. 훅은 현재 런타임의 마지막 드래그 위치를 기억하고, 기준 변이 같으면 기본 버튼과도 공유해요.

### 3. 기본 버튼과 전환하기

```tsx
<LynxConsole
  renderFloatingButton={
    enabled && (({ open }) => <MyFloatingButton open={open} />)
  }
/>
```

`enabled`가 false면 기본 버튼이 나와요. prop을 생략해도 같아요. 반면 렌더 콜백에서 `null`을 반환하면 버튼을 숨겨요. 이때는 다른 UI에서 `ref.open()`으로 열 수 있어요.
