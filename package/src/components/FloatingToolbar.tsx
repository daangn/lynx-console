import type { ReactNode } from "@lynx-js/react";
import "./ConsolePanel.css";

/** Space to leave above the first row, so the toolbar does not cover it at the top of the list */
export const TOOLBAR_SPACE = 40;

/** Right margin of the search field (8) + clear button (28) */
export const TOOLBAR_TRAILING_WIDTH = 36;

/** Width one more button takes up: the button (28) + gap (8) */
export const TOOLBAR_BUTTON_WIDTH = 36;

interface FloatingToolbarProps {
  children: ReactNode;
  // Reports the full width of the panel, not the width of the buttons
  onWidthChange?: ((width: number) => void) | undefined;
  // Set when the toolbar has chips on the left
  fullWidth?: boolean;
}

/** Shadow in the background color, so rows behind a floating button do not touch it */
export const getButtonShadow = (color: string, spread = 8): string =>
  `0 0 4px ${spread}px ${color}`;

/**
 * Transparent toolbar that floats over a list. It is only as wide as its buttons,
 * so rows that are visible next to the buttons still receive taps.
 */
export const FloatingToolbar = ({
  children,
  onWidthChange,
  fullWidth = false,
}: FloatingToolbarProps) => (
  <>
    <view
      className={"cp-toolbarRuler"}
      bindlayoutchange={(e) => onWidthChange?.(e.detail.width)}
    />
    <view
      className={
        fullWidth
          ? "cp-toolbar s-row cp-toolbar--fullWidth"
          : "cp-toolbar s-row"
      }
    >
      {children}
    </view>
  </>
);
