import { useEffect, useRef, useState } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useScrollEdges } from "../hooks/useScrollEdges";
import { Icon, type IconName } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import "./SegmentedControl.css";

export interface SegmentItem {
  key: string;
  label: string;
  // Shown before the label only while selected
  icon?: IconName | undefined;
  // Shown next to the label as "(3)", only on the selected tab
  count?: number | undefined;
}

interface SegmentedControlProps {
  items: SegmentItem[];
  selected: string;
  onSelect: (key: string) => void;
}

// Up to this many segments share the width equally; beyond it they scroll horizontally
const MAX_FILL_SEGMENTS = 5;
// Padding of .sc-row
const ROW_PADDING = 4;

export const SegmentedControl = ({
  items,
  selected,
  onSelect,
}: SegmentedControlProps) => {
  const colors = useThemeColors();
  const scrollable = items.length > MAX_FILL_SEGMENTS;

  // Fog covers only the side that has clipped segments
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const overflow = contentWidth - viewportWidth;
  const { atStart, atEnd, onScroll, scrollLeftRef } = useScrollEdges(overflow);
  const fogStart = scrollable && !atStart;
  const fogEnd = scrollable && viewportWidth > 0 && !atEnd;
  const fogColor = colors.bg.neutralWeak;

  // Segments differ in width, so the indicator position is the sum of the measured widths
  const [widths, setWidths] = useState<Record<string, number>>({});
  const setWidth = (key: string, width: number) => {
    setWidths((prev) =>
      prev[key] === width ? prev : { ...prev, [key]: width },
    );
  };

  let indicatorLeft = ROW_PADDING;
  for (const item of items) {
    if (item.key === selected) break;
    indicatorLeft += widths[item.key] ?? 0;
  }
  const indicatorWidth = widths[selected] ?? 0;
  const measured = items.every((item) => widths[item.key] !== undefined);

  // Enable the transition after the first paint so the indicator does not slide into place
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    if (!measured || animated) return;
    const timer = setTimeout(() => setAnimated(true), 50);
    return () => clearTimeout(timer);
  }, [measured, animated]);

  // Scroll the selected segment into view when it is clipped, including when the sheet reopens with a restored selection
  const scrollRef = useRef<NodesRef>(null);
  useEffect(() => {
    if (!scrollable || !measured || viewportWidth <= 0 || overflow <= 0) return;
    if (indicatorWidth <= 0) return;
    const start = indicatorLeft - ROW_PADDING;
    const end = indicatorLeft + indicatorWidth + ROW_PADDING;
    const current = scrollLeftRef.current;
    if (start >= current && end <= current + viewportWidth) return;
    const centered = indicatorLeft + indicatorWidth / 2 - viewportWidth / 2;
    const offset = Math.max(0, Math.min(overflow, centered));
    scrollRef.current
      ?.invoke({
        method: "scrollTo",
        params: { offset, smooth: animated },
        fail: () => {},
      })
      .exec();
  }, [
    scrollable,
    measured,
    viewportWidth,
    overflow,
    indicatorLeft,
    indicatorWidth,
  ]);

  const row = (
    <view
      className={`sc-row ${scrollable ? "sc-row-scroll" : "sc-row-fill"}`}
      bindlayoutchange={(e) => setContentWidth(e.detail.width)}
    >
      {measured && (
        <view
          className={`sc-indicator${animated ? " sc-indicator-animated" : ""}`}
          style={{
            left: `${indicatorLeft}px`,
            width: `${indicatorWidth}px`,
            backgroundColor: colors.bg.layerFloating,
          }}
        />
      )}
      {items.map((item) => {
        const isActive = item.key === selected;
        return (
          <view
            key={item.key}
            className={`sc-segment ${scrollable ? "sc-segment-hug" : "sc-segment-fill"}`}
            bindtap={() => onSelect(item.key)}
            bindlayoutchange={(e) => setWidth(item.key, e.detail.width)}
          >
            {isActive && item.icon && (
              <Icon name={item.icon} color={colors.fg.neutral} size={16} />
            )}
            <text
              className={"sc-segmentText"}
              style={{
                fontWeight: isActive ? fontWeight.bold : fontWeight.medium,
                color: isActive ? colors.fg.neutral : colors.fg.neutralSubtle,
              }}
            >
              {item.label}
              {isActive && item.count !== undefined && (
                <text
                  style={{
                    fontWeight: fontWeight.medium,
                    color: colors.fg.neutralSubtle,
                  }}
                >
                  {` (${item.count})`}
                </text>
              )}
            </text>
          </view>
        );
      })}
    </view>
  );

  return (
    <view className={"sc-root"}>
      <view
        className={"sc-track"}
        // scroll-view fires no layoutchange on Lynx web, so measure the track, which has the same width
        bindlayoutchange={(e) => setViewportWidth(e.detail.width)}
        style={{ backgroundColor: colors.bg.neutralWeak }}
      >
        {scrollable ? (
          <scroll-view
            ref={scrollRef}
            className={"sc-scroll"}
            scroll-orientation="horizontal"
            scroll-bar-enable={false}
            bindscroll={(e) => onScroll(e.detail.scrollLeft)}
          >
            {row}
          </scroll-view>
        ) : (
          row
        )}
        {fogStart && (
          <view
            className={"sc-fog sc-fog-start"}
            user-interaction-enabled={false}
            style={{
              backgroundImage: `linear-gradient(to right, ${fogColor}, ${fogColor}00)`,
            }}
          />
        )}
        {fogEnd && (
          <view
            className={"sc-fog sc-fog-end"}
            user-interaction-enabled={false}
            style={{
              backgroundImage: `linear-gradient(to left, ${fogColor}, ${fogColor}00)`,
            }}
          />
        )}
      </view>
    </view>
  );
};
