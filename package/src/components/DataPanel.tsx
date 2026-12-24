import { useInitData, useState } from "@lynx-js/react";
import { useThemeColors } from "../styles/ThemeContext";
import { formatLeaf, isExpandable } from "../utils/inspectValue";
import { Chips } from "./Chips";
import "./DataPanel.css";
import { ValueText, ValueTree } from "./ValueTree";

const SOURCES = ["initData", "globalProps", "SystemInfo"] as const;
type Source = (typeof SOURCES)[number];

// Kept in module scope so the selected tab survives closing and reopening the sheet
let savedSource: Source = "initData";

/** Built-in tab that shows the initData and globalProps passed by the host, plus SystemInfo */
export const DataPanel = () => {
  const colors = useThemeColors();
  const [source, setSource] = useState<Source>(savedSource);
  const [expandedPaths, setExpandedPaths] = useState(new Set<string>());
  const initData = useInitData();

  const values: Record<Source, unknown> = {
    initData,
    globalProps: lynx.__globalProps,
    SystemInfo: typeof SystemInfo === "undefined" ? undefined : SystemInfo,
  };
  const value = values[source];

  return (
    <view className={"s-col s-grow"}>
      <view className={"dp-toolbar s-row"}>
        <Chips
          items={SOURCES.map((item) => ({ key: item, label: item }))}
          isActive={(key) => key === source}
          onTap={(key) => {
            savedSource = key as Source;
            setSource(savedSource);
          }}
        />
      </view>
      {/* The key resets the scroll position when the source changes */}
      <scroll-view
        key={source}
        className={"s-grow"}
        scroll-orientation="vertical"
      >
        <view
          className={"dp-box"}
          style={{ backgroundColor: colors.palette.gray100 }}
        >
          {isExpandable(value) ? (
            <ValueTree
              value={value}
              path={source}
              hideEmptyGutter
              isExpanded={(path) => expandedPaths.has(path)}
              toggle={(path) =>
                setExpandedPaths((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(path)) next.add(path);
                  return next;
                })
              }
            />
          ) : (
            <ValueText segments={[formatLeaf(value)]} />
          )}
        </view>
      </scroll-view>
    </view>
  );
};
