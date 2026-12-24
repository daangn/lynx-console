import type { RefObject } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import "./NetworkPanel.css";
import { Icon } from "../icons/Icon";
import { SearchField } from "./SearchField";

interface NetworkSearchBarProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  searchInputRef: RefObject<NodesRef>;
  totalMatches: number;
  activeIndex: number;
  goToMatch: (delta: number) => void;
  clearNetworks: () => void;
}

export const NetworkSearchBar = ({
  searchQuery,
  setSearchQuery,
  searchInputRef,
  totalMatches,
  activeIndex,
  goToMatch,
  clearNetworks,
}: NetworkSearchBarProps) => {
  const colors = useThemeColors();

  return (
    <view className={"cp-toolbar"}>
      <SearchField
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        inputRef={searchInputRef}
        placeholder="Search url, request & response..."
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
        style={{ backgroundColor: colors.bg.neutralWeak }}
        bindtap={clearNetworks}
      >
        <Icon name="trash" color={colors.fg.neutralMuted} size={16} />
      </view>
    </view>
  );
};
