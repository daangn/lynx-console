import { type RefObject, useState } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import "./NetworkPanel.css";
import { Icon } from "../icons/Icon";
import {
  FloatingToolbar,
  getButtonShadow,
  TOOLBAR_BUTTON_WIDTH,
  TOOLBAR_TRAILING_WIDTH,
} from "./FloatingToolbar";
import { SearchField } from "./SearchField";

interface NetworkSearchBarProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  searchInputRef: RefObject<NodesRef>;
  totalMatches: number;
  activeIndex: number;
  goToMatch: (delta: number) => void;
  clearNetworks: () => void;
  showChart: boolean;
  toggleChart: () => void;
}

export const NetworkSearchBar = ({
  searchQuery,
  setSearchQuery,
  searchInputRef,
  totalMatches,
  activeIndex,
  goToMatch,
  clearNetworks,
  showChart,
  toggleChart,
}: NetworkSearchBarProps) => {
  const colors = useThemeColors();
  const [panelWidth, setPanelWidth] = useState(0);

  return (
    <FloatingToolbar onWidthChange={setPanelWidth}>
      <view
        className={"np-clearButton np-chartButton"}
        style={{
          backgroundColor: showChart
            ? colors.fg.neutral
            : colors.bg.neutralWeak,
          // It sits above the search button's shadow, so its own must not reach that button
          boxShadow: getButtonShadow(colors.bg.layerFloating, 4),
        }}
        bindtap={toggleChart}
      >
        <Icon
          name="chart"
          color={
            showChart
              ? colors.bg.layerFloating
              : // Search results show in the list, so the chart waits until the search ends
                searchQuery.trim()
                ? colors.fg.disabled
                : colors.fg.neutralMuted
          }
          size={16}
        />
      </view>
      <SearchField
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        inputRef={searchInputRef}
        placeholder="Search url, request & response..."
        openWidth={
          panelWidth > 0
            ? panelWidth - TOOLBAR_TRAILING_WIDTH - TOOLBAR_BUTTON_WIDTH
            : undefined
        }
        onConfirm={() => goToMatch(1)}
        trailing={
          <view className={"np-matchNav"}>
            <text
              className={"np-matchCount t2"}
              style={{
                fontWeight: fontWeight.medium,
                color: colors.fg.neutralSubtle,
              }}
            >
              {totalMatches > 0 ? `${activeIndex + 1}/${totalMatches}` : "0/0"}
            </text>
            {[
              { delta: -1, icon: "chevronUp" as const },
              { delta: 1, icon: "chevronDown" as const },
            ].map(({ delta, icon }) => (
              <view
                key={icon}
                className={"np-matchNavButton"}
                style={{ backgroundColor: colors.bg.neutralWeak }}
                bindtap={() => goToMatch(delta)}
              >
                <Icon
                  name={icon}
                  color={
                    totalMatches > 0
                      ? colors.fg.neutralMuted
                      : colors.fg.disabled
                  }
                  size={14}
                />
              </view>
            ))}
          </view>
        }
      />
      <view
        className={"np-clearButton"}
        style={{
          backgroundColor: colors.bg.neutralWeak,
          boxShadow: getButtonShadow(colors.bg.layerFloating),
        }}
        bindtap={clearNetworks}
      >
        <Icon name="trash" color={colors.fg.neutralMuted} size={16} />
      </view>
    </FloatingToolbar>
  );
};
