import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { LogEntry, LogLevel } from "../types";
import { createSearchFilter } from "../utils/logSearch";
import "./ConsolePanel.css";
import { Icon } from "../icons/Icon";
import { Chips } from "./Chips";
import {
  FloatingToolbar,
  getButtonShadow,
  TOOLBAR_TRAILING_WIDTH,
} from "./FloatingToolbar";
import { LogList } from "./LogList";
import { SearchField } from "./SearchField";

export const LOG_LEVELS: LogLevel[] = ["log", "info", "debug", "warn", "error"];

// How long the typing has to pause before the list is searched
const SEARCH_DELAY = 150;

interface LevelFilter {
  enabled: Set<LogLevel>;
  toggle: (level: LogLevel) => void;
}

interface LogPanelProps {
  allEntries: LogEntry[];
  // 필터 탭 · 레벨로 이미 걸러진 로그예요
  logs: LogEntry[];
  // Number of logs in this tab, before level and search narrowing. Used as the denominator of "3 / 42"
  totalCount: number;
  // Text shown when this tab has no logs at all
  emptyText: string;
  clearLogs: () => void;
  renderEntry?: ((entry: LogEntry) => ReactNode) | undefined;
  showPerformanceIcon?: boolean | undefined;
  // When given, renders the level chips. Only passed while the Log tab is on
  levelFilter?: LevelFilter | undefined;
  // Network 전용 화면과 같은 검색어를 써요
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}

export const LogPanel = ({
  logs,
  allEntries,
  totalCount,
  emptyText,
  clearLogs,
  renderEntry,
  showPerformanceIcon,
  levelFilter,
  searchQuery,
  setSearchQuery,
}: LogPanelProps) => {
  const colors = useThemeColors();
  const [headerWidth, setHeaderWidth] = useState(0);
  const searchInputRef = useRef<NodesRef>(null);

  useEffect(() => {
    if (searchQuery) {
      searchInputRef.current
        ?.invoke({ method: "setValue", params: { value: searchQuery } })
        .exec();
    }
  }, []);

  // Per-level counts shown on the chips, before the level filter applies
  const levelCounts = useMemo(() => {
    const counts: Record<LogLevel, number> = {
      log: 0,
      info: 0,
      debug: 0,
      warn: 0,
      error: 0,
    };
    for (const entry of allEntries) {
      if (entry.source === undefined && entry.level in counts) {
        counts[entry.level] += 1;
      }
    }
    return counts;
  }, [allEntries]);

  // Searching reads every logged object, so wait until the typing pauses
  const filterQuery = useDebouncedValue(searchQuery, SEARCH_DELAY);
  const searchFilter = useMemo(
    () => createSearchFilter(filterQuery),
    [filterQuery],
  );
  const visibleLogs = useMemo(
    () => logs.filter(searchFilter),
    [logs, searchFilter],
  );

  // The toolbar is only as wide as its buttons, so the open width comes from the panel.
  // With chips, the search field pushes them out. They come back when search closes
  const searchOpenWidth =
    headerWidth > 0 ? headerWidth - TOOLBAR_TRAILING_WIDTH : undefined;

  return (
    <view className={"cp-logContainer"}>
      <LogList
        logs={visibleLogs}
        allEntries={allEntries}
        emptyText={
          totalCount === 0 ? emptyText : "No logs match the current filter."
        }
        renderEntry={renderEntry}
        searchQuery={filterQuery}
        showPerformanceIcon={showPerformanceIcon}
      />
      <FloatingToolbar
        onWidthChange={setHeaderWidth}
        fullWidth={levelFilter !== undefined}
      >
        {levelFilter && (
          <Chips
            items={LOG_LEVELS.map((level) => ({
              key: level,
              label: level.toUpperCase(),
              count: levelCounts[level],
            }))}
            isActive={(key) => levelFilter.enabled.has(key as LogLevel)}
            onTap={(key) => levelFilter.toggle(key as LogLevel)}
          />
        )}
        {/* With chips, push the search button to the right edge */}
        {levelFilter && <view className={"cp-headerSpacer"} />}
        <SearchField
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          inputRef={searchInputRef}
          placeholder="Search logs, url, request & response..."
          openWidth={searchOpenWidth}
          // Shows how many of the total the search matched
          trailing={
            // Nested text does not inherit font size on Android, so use two sibling texts and center them vertically
            <view className={"cp-logCount"}>
              <text
                className={"t2"}
                style={{
                  fontWeight: fontWeight.bold,
                  color: colors.fg.neutralMuted,
                }}
              >
                {String(visibleLogs.length)}
              </text>
              <text
                className={"t2"}
                style={{
                  fontWeight: fontWeight.regular,
                  color: colors.fg.neutralSubtle,
                }}
              >
                {` / ${totalCount}`}
              </text>
            </view>
          }
        />
        <view
          className={"cp-clearButton"}
          style={{
            backgroundColor: colors.bg.neutralWeak,
            boxShadow: getButtonShadow(colors.bg.layerFloating),
          }}
          bindtap={clearLogs}
        >
          <Icon name="trash" color={colors.fg.neutralMuted} size={16} />
        </view>
      </FloatingToolbar>
    </view>
  );
};
