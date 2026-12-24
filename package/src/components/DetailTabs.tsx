import type { ReactNode } from "@lynx-js/react";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
import "./NetworkPanel.css";

interface DetailTabsProps<T extends string> {
  tabs: { tab: T; label: string }[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  // Buttons at the end of the row
  children?: ReactNode;
}

/** Tabs of an opened row, shared by network requests and performance entries */
export function DetailTabs<T extends string>({
  tabs,
  activeTab,
  onSelectTab,
  children,
}: DetailTabsProps<T>) {
  const colors = useThemeColors();
  return (
    <view className={"np-tabs"}>
      {tabs.map(({ tab, label }) => {
        const isActive = activeTab === tab;
        return (
          <view
            key={tab}
            className={"np-tab"}
            style={{
              backgroundColor: isActive ? colors.bg.neutralWeak : "transparent",
            }}
            bindtap={() => onSelectTab(tab)}
          >
            <text
              className={"t2"}
              style={textStyle(
                isActive ? colors.fg.neutral : colors.fg.neutralSubtle,
                fontWeight.medium,
              )}
            >
              {label}
            </text>
          </view>
        );
      })}
      {children && <view className={"np-tabsActions s-row"}>{children}</view>}
    </view>
  );
}
