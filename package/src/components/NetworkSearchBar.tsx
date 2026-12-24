import { type RefObject, useState } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
import { ToolbarButton } from "./ToolbarButton";
import "./NetworkPanel.css";
import { Icon } from "../icons/Icon";
import {
  FloatingToolbar,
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
      {/* It sits above the search button's shadow, so its own must not reach that button */}
      <ToolbarButton
        icon="chart"
        onTap={toggleChart}
        active={showChart}
        // Search results show in the list, so the chart waits until the search ends
        disabled={searchQuery.trim().length > 0}
        className={"np-chartButton"}
        shadowSpread={4}
      />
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
          <view className={"np-matchNav s-row"}>
            <text
              className={"np-matchCount t2"}
              style={textStyle(colors.fg.neutralSubtle, fontWeight.medium)}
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
      <ToolbarButton icon="trash" onTap={clearNetworks} />
    </FloatingToolbar>
  );
};
