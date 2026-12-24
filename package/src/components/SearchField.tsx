import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "@lynx-js/react";
import type { BaseEvent, InputInputEvent, NodesRef } from "@lynx-js/types";
import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, isDarkColors } from "../styles/theme";
import { getButtonShadow } from "./FloatingToolbar";
import "./SearchField.css";

const COLLAPSED_WIDTH = 28;
const FOCUS_RETRY_DELAY = 120;

interface SearchFieldProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  inputRef: RefObject<NodesRef>;
  placeholder: string;
  onConfirm?: (() => void) | undefined;
  // Shown at the right of the input while there is a query (match navigation, etc.)
  trailing?: ReactNode;
  // When given, grows to this width (px) and pushes siblings away, not just into the remaining width
  openWidth?: number | undefined;
}

// Normally just a search button; tapping it expands into a search field over the remaining width
export const SearchField = ({
  searchQuery,
  setSearchQuery,
  inputRef,
  placeholder,
  onConfirm,
  trailing,
  openWidth: fixedOpenWidth,
}: SearchFieldProps) => {
  const colors = useThemeColors();
  const hasQuery = searchQuery.length > 0;
  const [opened, setOpened] = useState(hasQuery);
  const [slotWidth, setSlotWidth] = useState(0);
  const [animated, setAnimated] = useState(false);
  const isOpen = opened || hasQuery;
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelFocusRetry = () => {
    if (!focusTimerRef.current) return;
    clearTimeout(focusTimerRef.current);
    focusTimerRef.current = null;
  };

  useEffect(() => cancelFocusRetry, []);

  const fixed = fixedOpenWidth !== undefined;
  const ready = fixed || slotWidth > 0;

  // Enable the transition only after the width is known, so the first render does not animate
  useEffect(() => {
    if (!ready || animated) return;
    const timer = setTimeout(() => setAnimated(true), 50);
    return () => clearTimeout(timer);
  }, [ready, animated]);

  const open = () => {
    if (isOpen) return;
    setOpened(true);
    // Android cannot focus a zero-width input, so this one may fail and the retry below takes over
    inputRef.current?.invoke({ method: "focus", fail: () => {} }).exec();
    cancelFocusRetry();
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      inputRef.current?.invoke({ method: "focus" }).exec();
    }, FOCUS_RETRY_DELAY);
  };

  const close = () => {
    cancelFocusRetry();
    setSearchQuery("");
    setOpened(false);
    inputRef.current
      ?.invoke({ method: "setValue", params: { value: "" } })
      .exec();
    inputRef.current?.invoke({ method: "blur" }).exec();
  };

  const measuredWidth = slotWidth > 0 ? `${slotWidth}px` : "100%";
  const openWidth = fixed ? `${fixedOpenWidth}px` : measuredWidth;

  return (
    <view
      className={fixed ? "sf-slot sf-slot--fixed" : "sf-slot"}
      bindlayoutchange={(e) => setSlotWidth(e.detail.width)}
    >
      <view
        className={animated ? "sf-pill sf-pill-animated" : "sf-pill"}
        style={{
          width: isOpen ? openWidth : `${COLLAPSED_WIDTH}px`,
          backgroundColor: colors.bg.neutralWeak,
          boxShadow: getButtonShadow(colors.bg.layerFloating),
        }}
        bindtap={open}
      >
        <view className={"sf-icon"}>
          <Icon
            name="search"
            color={isOpen ? colors.fg.placeholder : colors.fg.neutralMuted}
            size={isOpen ? 14 : 16}
          />
        </view>
        <input
          ref={inputRef}
          className={
            isDarkColors(colors) ? "sf-input sf-input--dark t3" : "sf-input t3"
          }
          style={{
            fontWeight: fontWeight.regular,
            color: colors.fg.neutral,
            caretColor: colors.palette.green600,
          }}
          placeholder={placeholder}
          bindinput={(e: BaseEvent<"bindinput", InputInputEvent>) =>
            setSearchQuery(e.detail.value)
          }
          bindconfirm={onConfirm}
          // Collapse back to the button when focus leaves with no query
          bindblur={() => {
            if (hasQuery) return;
            // Focusing again after collapsing would only bring the keyboard up
            cancelFocusRetry();
            setOpened(false);
          }}
        />
        {isOpen && hasQuery && trailing}
        {isOpen && (
          <view className={"sf-close"} catchtap={close}>
            <Icon name="close" color={colors.fg.placeholder} size={14} />
          </view>
        )}
      </view>
    </view>
  );
};
