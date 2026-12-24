import { useState } from "@lynx-js/react";
import { useScrollEdges } from "../hooks/useScrollEdges";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import "./Chips.css";

const FOG_THRESHOLD = 1;

export interface ChipItem {
  key: string;
  label: string;
  // When given, shown faintly next to the label
  count?: number | undefined;
}

interface ChipsProps {
  items: ChipItem[];
  isActive: (key: string) => boolean;
  onTap: (key: string) => void;
}

// A row of chips where only the active ones stand out. The others use the panel color instead of
// being transparent, because the chips float over the list. Used both for toggling several,
// like the level filter, and for picking one, like the Data tab. Scrolls horizontally when space
// runs out and fades the clipped edge with fog
export const Chips = ({ items, isActive, onTap }: ChipsProps) => {
  const colors = useThemeColors();
  const [contentWidth, setContentWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const overflow = contentWidth - viewportWidth;
  const { atStart, atEnd, onScroll } = useScrollEdges(overflow);

  const row = (
    <view
      className={"lc-row"}
      bindlayoutchange={(e) => setContentWidth(e.detail.width)}
    >
      {items.map((item) => {
        const active = isActive(item.key);
        return (
          <view
            key={item.key}
            className={"lc-chip"}
            style={{
              backgroundColor: active
                ? colors.bg.neutralWeak
                : colors.bg.layerFloating,
            }}
            bindtap={() => onTap(item.key)}
          >
            <text
              className={"t2"}
              style={{
                fontWeight: fontWeight.medium,
                color: active ? colors.fg.neutralMuted : colors.fg.placeholder,
              }}
            >
              {item.label}
            </text>
            {item.count !== undefined && (
              <text
                className={"t2"}
                style={{
                  fontWeight: fontWeight.regular,
                  color: active
                    ? colors.fg.neutralSubtle
                    : colors.fg.placeholder,
                }}
              >
                {String(item.count)}
              </text>
            )}
          </view>
        );
      })}
    </view>
  );

  // Before the chips are measured, render them without scrolling to learn the width first
  if (contentWidth === 0) {
    return <view className={"lc-root lc-root--measuring"}>{row}</view>;
  }

  const scrollable = viewportWidth > 0 && overflow > FOG_THRESHOLD;
  const fogStart = scrollable && !atStart;
  const fogEnd = scrollable && !atEnd;
  const fogColor = colors.bg.layerFloating;

  return (
    <view
      className={"lc-root"}
      style={{ width: `${contentWidth}px` }}
      bindlayoutchange={(e) => setViewportWidth(e.detail.width)}
    >
      <scroll-view
        className={"lc-scroll"}
        scroll-orientation="horizontal"
        scroll-bar-enable={false}
        bindscroll={(e) => onScroll(e.detail.scrollLeft)}
      >
        {row}
      </scroll-view>
      {fogStart && (
        <view
          className={"lc-fog lc-fog-start"}
          user-interaction-enabled={false}
          style={{
            backgroundImage: `linear-gradient(to right, ${fogColor}, ${fogColor}00)`,
          }}
        />
      )}
      {fogEnd && (
        <view
          className={"lc-fog lc-fog-end"}
          user-interaction-enabled={false}
          style={{
            backgroundImage: `linear-gradient(to left, ${fogColor}, ${fogColor}00)`,
          }}
        />
      )}
    </view>
  );
};
