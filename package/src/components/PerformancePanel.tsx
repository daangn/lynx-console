import { useState } from "@lynx-js/react";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { PerformanceEntryData } from "../types";
import "./PerformancePanel.css";
import { Icon } from "../icons/Icon";
import {
  FloatingToolbar,
  getButtonShadow,
  TOOLBAR_SPACE,
} from "./FloatingToolbar";
import { PerformanceListItem } from "./PerformanceListItem";

interface PerformancePanelProps {
  performances: PerformanceEntryData[];
  clearPerformances: () => void;
}

export const PerformancePanel = ({
  performances,
  clearPerformances,
}: PerformancePanelProps) => {
  const colors = useThemeColors();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <view className={"pp-container"}>
      {performances.length === 0 ? (
        <view className={"pp-placeholder"}>
          <text
            className={"pp-placeholderText t4"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.disabled,
            }}
          >
            No performance data yet...
          </text>
        </view>
      ) : (
        <list scroll-orientation="vertical" className={"pp-list"}>
          {performances.map((perf, index) => (
            <list-item key={perf.id} item-key={perf.id}>
              <view
                style={{
                  paddingTop: index === 0 ? `${TOOLBAR_SPACE}px` : "0px",
                }}
              >
                <PerformanceListItem
                  perf={perf}
                  expanded={selectedId === perf.id}
                  onToggle={() =>
                    setSelectedId(selectedId === perf.id ? null : perf.id)
                  }
                />
              </view>
            </list-item>
          ))}
        </list>
      )}
      <FloatingToolbar>
        <view
          bindtap={clearPerformances}
          className={"pp-clearButton"}
          style={{
            backgroundColor: colors.bg.neutralWeak,
            boxShadow: getButtonShadow(colors.bg.layerFloating),
          }}
        >
          <Icon name="trash" color={colors.fg.neutralMuted} size={16} />
        </view>
      </FloatingToolbar>
    </view>
  );
};
