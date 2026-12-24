import { type ReactNode, useEffect, useMemo, useState } from "@lynx-js/react";
import { useConsole, useNetwork, usePerformance } from "../hooks";
import type { CustomTab, LogEntry, LogLevel } from "../types";
import { matchesLogFilter } from "../utils/matchesLogFilter";
import { mergeConsoleEntries } from "../utils/mergeConsoleEntries";
import { isNetworkLog, isPerformanceLog } from "../utils/networkLog";
import "./ConsolePanel.css";
import { DataPanel } from "./DataPanel";
import { LOG_LEVELS, LogPanel } from "./LogPanel";
import { NetworkPanel } from "./NetworkPanel";
import { ReplInput } from "./ReplInput";
import { SegmentedControl, type SegmentItem } from "./SegmentedControl";

interface ConsolePanelProps {
  customTabs?: CustomTab[];
  showDataTab?: boolean;
}

// 필터 탭 하나. match 로 통합 리스트에서 걸러내요
interface FilterTab extends SegmentItem {
  match: (log: LogEntry) => boolean;
  renderEntry?: ((entry: LogEntry) => ReactNode) | undefined;
}

// Segment that shows everything without a filter. Named so it cannot clash with a custom tab key
const ALL_KEY = "__all__";
// Built-in tab that shows globalProps and initData
const DATA_KEY = "__data__";

// 시트를 닫았다 열어도 필터가 유지되게 모듈 스코프에 들고 있어요
let savedSelected: string | null = null;
let savedLevels: Set<LogLevel> | null = null;
let savedSearchQuery = "";

const buildFilterTabs = (customTabs: CustomTab[] | undefined): FilterTab[] => {
  const state = globalThis.__LYNX_CONSOLE__?.state;
  const tabs: FilterTab[] = [];

  if (state?.logs) {
    tabs.push({
      key: "log",
      label: "Log",
      icon: "terminal",
      // 모니터가 넣은 게 아닌, 사용자가 직접 호출한 console 로그예요
      match: (log) => log.source === undefined,
    });
  }

  if (state?.networks) {
    tabs.push({
      key: "network",
      label: "Network",
      icon: "network",
      match: isNetworkLog,
    });
  }

  if (state?.performances) {
    tabs.push({
      key: "performance",
      label: "Perf",
      icon: "performance",
      match: isPerformanceLog,
    });
  }

  for (const tab of customTabs ?? []) {
    if (!("filter" in tab)) continue;
    tabs.push({
      key: tab.key,
      label: tab.label,
      match: (log) => matchesLogFilter(log, tab.filter),
      renderEntry: tab.renderEntry,
    });
  }

  return tabs;
};

export const ConsolePanel = ({
  customTabs,
  showDataTab = true,
}: ConsolePanelProps) => {
  const { logs, clearLogs } = useConsole();
  const { networks, clearNetworks } = useNetwork();
  const { performances, clearPerformances } = usePerformance();
  const entries = useMemo(
    () => mergeConsoleEntries(logs, networks, performances),
    [logs, networks, performances],
  );

  const filterTabs = useMemo(() => buildFilterTabs(customTabs), [customTabs]);
  // 로그가 아니라 임의 UI 를 그리는 탭이에요. 누르면 본문을 통째로 갈아끼워요
  const contentTabs = useMemo(
    () => (customTabs ?? []).filter((tab) => !("filter" in tab)),
    [customTabs],
  );

  // Only one filter tab is on at a time. null means All, which shows everything
  const [selected, setSelected] = useState<string | null>(() => savedSelected);
  const [enabledLevels, setEnabledLevels] = useState<Set<LogLevel>>(
    () => savedLevels ?? new Set(LOG_LEVELS),
  );
  const [activeContentTab, setActiveContentTab] = useState<string | null>(null);
  // 통합 리스트와 Network 전용 화면이 검색어를 같이 써요
  const [searchQuery, setSearchQuery] = useState(savedSearchQuery);

  useEffect(() => {
    savedSelected = selected;
  }, [selected]);

  useEffect(() => {
    savedSearchQuery = searchQuery;
  }, [searchQuery]);

  useEffect(() => {
    savedLevels = enabledLevels;
  }, [enabledLevels]);

  const activeTab = contentTabs.find((tab) => tab.key === activeContentTab);
  // Network 탭만 단독으로 켜면 매치 순회가 되는 전용 패널을 보여줘요
  const networkOnly = !activeContentTab && selected === "network";
  // 레벨 필터는 Log 탭을 켰을 때만 의미가 있어요
  const showLevelFilter = !activeContentTab && selected === "log";

  const activeFilterTab = filterTabs.find((tab) => tab.key === selected);

  // 아무것도 안 켜면 전부 보여줘요
  const filteredLogs = useMemo(() => {
    return entries.filter((log) => {
      if (
        showLevelFilter &&
        log.source === undefined &&
        !enabledLevels.has(log.level)
      )
        return false;
      return activeFilterTab ? activeFilterTab.match(log) : true;
    });
  }, [entries, activeFilterTab, enabledLevels, showLevelFilter]);

  const clearAll = () => {
    clearLogs();
    clearNetworks();
    clearPerformances();
  };

  const segments = useMemo<SegmentItem[]>(() => {
    // Count shown next to the tab name: the total before search and level narrowing
    const countOf = (tab: FilterTab) => entries.filter(tab.match).length;
    return [
      { key: ALL_KEY, label: "All", icon: "all", count: entries.length },
      // Built-in tabs come first, then the tabs the app added
      ...filterTabs
        .filter((tab) => tab.icon)
        .map((tab) => ({
          key: tab.key,
          label: tab.label,
          icon: tab.icon,
          count: countOf(tab),
        })),
      ...(showDataTab
        ? [{ key: DATA_KEY, label: "Data", icon: "data" as const }]
        : []),
      ...filterTabs
        .filter((tab) => !tab.icon)
        .map((tab) => ({
          key: tab.key,
          label: tab.label,
          count: countOf(tab),
        })),
      ...contentTabs.map(({ key, label }) => ({ key, label })),
    ];
  }, [filterTabs, contentTabs, showDataTab, entries]);

  const selectSegment = (key: string) => {
    if (key === DATA_KEY || contentTabs.some((tab) => tab.key === key)) {
      setSelected(null);
      setActiveContentTab(key);
      return;
    }
    setActiveContentTab(null);
    setSelected(key === ALL_KEY ? null : key);
  };

  const toggleLevel = (level: LogLevel) => {
    setEnabledLevels((prev) => {
      const next = new Set(prev);
      if (!next.delete(level)) next.add(level);
      return next;
    });
  };

  if (filterTabs.length === 0 && contentTabs.length === 0 && !showDataTab) {
    return null;
  }

  const renderBody = () => {
    if (showDataTab && activeContentTab === DATA_KEY) {
      return <DataPanel />;
    }
    if (activeTab && "renderContent" in activeTab) {
      return activeTab.renderContent();
    }
    if (networkOnly) {
      return (
        <NetworkPanel
          networks={networks}
          clearNetworks={clearAll}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
        />
      );
    }
    // Number of logs in this tab, before level and search narrowing
    const tabTotalCount = activeFilterTab
      ? entries.filter(activeFilterTab.match).length
      : entries.length;
    // Each tab is empty for a different reason, so the text follows the tab
    const tabEmptyText =
      activeFilterTab === undefined || activeFilterTab.key === "log"
        ? 'No logs yet. Try console.log("Hello!")'
        : activeFilterTab.key === "performance"
          ? "No performance data yet"
          : `No ${activeFilterTab.label} logs yet`;
    return (
      <LogPanel
        logs={filteredLogs}
        allEntries={entries}
        totalCount={tabTotalCount}
        emptyText={tabEmptyText}
        clearLogs={clearAll}
        renderEntry={activeFilterTab?.renderEntry}
        showPerformanceIcon={activeFilterTab?.key !== "performance"}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        levelFilter={
          showLevelFilter
            ? { enabled: enabledLevels, toggle: toggleLevel }
            : undefined
        }
      />
    );
  };

  return (
    <view className="cp-container s-col">
      <SegmentedControl
        items={segments}
        selected={activeContentTab ?? selected ?? ALL_KEY}
        onSelect={selectSegment}
      />
      {renderBody()}
      {/* 어떤 탭을 보고 있든 코드는 실행할 수 있어야 해요 */}
      <ReplInput />
    </view>
  );
};
