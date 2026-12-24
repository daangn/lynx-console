import {
  type ForwardedRef,
  forwardRef,
  type ReactNode,
  useImperativeHandle,
  useMemo,
  useState,
} from "@lynx-js/react";
import BottomSheet from "./components/BottomSheet.jsx";
import { ConsolePanel } from "./components/ConsolePanel.jsx";
import "./components/FloatingButton.css";
import "./styles/tokens.css";
import { FloatingButton } from "./components/FloatingButton.jsx";
import { CopyContext } from "./hooks/CopyContext";
import { FloatingButtonPositionContext } from "./hooks/FloatingButtonPositionContext";
import { useLatestFcp } from "./hooks/useLatestFcp";
import { readSystemInfoViewport, useViewport } from "./hooks/useViewport";
import { isWebPlatform } from "./shared/isWebPlatform";
import { ThemeProvider } from "./styles/ThemeContext";
import { getColors } from "./styles/theme";
import type { CustomTab } from "./types";

export interface LynxConsoleHandle {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
}

export interface FloatingButtonRenderProps {
  open: () => void;
  isOpen: boolean;
}

export interface LynxConsoleProps {
  /** Replaces the entire default button. Pass false for the default; return null to hide it. */
  renderFloatingButton?:
    | false
    | ((props: FloatingButtonRenderProps) => ReactNode);
  theme?: "light" | "dark";
  safeAreaInsetBottom?: string;
  safeAreaInsetTop?: string;
  customTabs?: CustomTab[];
  /** Shows the built-in Data tab with init data, `lynx.__globalProps` and `SystemInfo`. Defaults to true. */
  showDataTab?: boolean;
  initialPosition?: {
    top?: number;
    left?: number;
    right?: number;
    bottom?: number;
  };
  /**
   * Opens the sheet inside Lynx `<overlay>` so it floats above the page regardless of where
   * LynxConsole is mounted. The host app must register the `overlay` element.
   */
  useOverlay?: boolean;
  /**
   * Receives the text when a copy button is tapped. Lynx has no clipboard API, so write it
   * to the clipboard with your own native module. Copy buttons only show when this is set.
   */
  onCopy?: (text: string) => void;
}

const LynxConsole = forwardRef<LynxConsoleHandle, LynxConsoleProps>(
  (
    {
      theme = "light",
      safeAreaInsetBottom = "50px",
      safeAreaInsetTop,
      customTabs,
      showDataTab = true,
      initialPosition,
      renderFloatingButton,
      useOverlay = false,
      onCopy,
    },
    ref: ForwardedRef<LynxConsoleHandle>,
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const [shouldClose, setShouldClose] = useState(false);
    const latestFcp = useLatestFcp();
    const viewport = useViewport();
    const { measure } = viewport;
    // overlay 는 화면 전체에 떠서, 사이드 패널로 열지는 기기 화면 크기를 기준으로 봐요
    const { width: viewportWidth, height: viewportHeight } =
      useOverlay && !isWebPlatform ? readSystemInfoViewport() : viewport;
    // 가로가 세로보다 긴 화면(펼친 폴더블 · 태블릿 · 가로모드)에서는
    // 바텀시트가 너무 납작해져서 사이드 패널로 열어요
    const layout =
      viewportWidth !== undefined &&
      viewportHeight !== undefined &&
      viewportWidth > viewportHeight
        ? "side"
        : "bottom";
    const colors = useMemo(() => getColors(theme), [theme]);

    useImperativeHandle(ref, () => ({
      open: () => {
        measure();
        setIsOpen(true);
        setShouldClose(false);
      },
      close: () => {
        setShouldClose(true);
      },
      isOpen: () => isOpen,
    }));

    const handleOpenBottomSheet = () => {
      measure();
      setIsOpen(true);
      setShouldClose(false);
    };

    const handleCloseBottomSheet = () => {
      setIsOpen(false);
      setShouldClose(false);
    };

    return (
      <ThemeProvider value={colors}>
        <FloatingButtonPositionContext.Provider value={initialPosition}>
          <view
            style={{
              backgroundColor: renderFloatingButton
                ? "transparent"
                : colors.bg.layerDefault,
              color: colors.fg.neutral,
            }}
          >
            {renderFloatingButton ? (
              renderFloatingButton({ open: handleOpenBottomSheet, isOpen })
            ) : (
              <FloatingButton
                bindtap={handleOpenBottomSheet}
                initialPosition={initialPosition}
              >
                <text
                  className="fb-title t4"
                  style={{
                    fontWeight: "500",
                    color: colors.bg.layerDefault,
                  }}
                >
                  LynxConsole
                </text>
                {/* web은 performance entry가 오지 않아 실제 수집된 경우에만 표시해요 */}
                {(!isWebPlatform || latestFcp) && (
                  <text
                    className="fb-subtitle t3"
                    style={{
                      fontWeight: "400",
                      color: colors.bg.layerDefault,
                    }}
                  >
                    {`${latestFcp?.name ?? "FCP"}: ${latestFcp?.duration ? latestFcp.duration.toFixed(2) : "--"}ms`}
                  </text>
                )}
              </FloatingButton>
            )}
            {isOpen && (
              <BottomSheet
                isOpen={isOpen}
                shouldClose={shouldClose}
                onClose={handleCloseBottomSheet}
                safeAreaInsetBottom={safeAreaInsetBottom}
                safeAreaInsetTop={safeAreaInsetTop}
                layout={layout}
                viewportWidth={viewportWidth}
                useOverlay={useOverlay}
              >
                <CopyContext.Provider value={onCopy}>
                  <ConsolePanel
                    customTabs={customTabs}
                    showDataTab={showDataTab}
                  />
                </CopyContext.Provider>
              </BottomSheet>
            )}
          </view>
        </FloatingButtonPositionContext.Provider>
      </ThemeProvider>
    );
  },
);

export type {
  CustomContentTab,
  CustomLogTab,
  CustomTab,
  LogEntry,
  LogFilter,
  LogLevel,
  LogMonitorOptions,
  NetworkMonitorOptions,
} from "./types";
export { isNetworkLog, isPerformanceLog } from "./utils/networkLog";
export default LynxConsole;

export type {
  InitialPosition,
  UseFloatingButtonDragOptions,
} from "./hooks/useFloatingButtonDrag";
export { useFloatingButtonDrag } from "./hooks/useFloatingButtonDrag";
