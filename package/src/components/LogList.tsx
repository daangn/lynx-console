import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useFollowBottom } from "../hooks/useFollowBottom";
import { alignNodeToTop } from "../hooks/useScrollToActiveMatch";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { LogEntry } from "../types";
import { getFirstMatchPath } from "../utils/logSearch";
import "./ConsolePanel.css";
import { TOOLBAR_SPACE } from "./FloatingToolbar";
import { JumpToBottom } from "./JumpToBottom";
import { LogItem } from "./LogItem";

// Time for the rows a search opened to finish their layout
const LAYOUT_DELAY = 80;

interface LogListProps {
  logs: LogEntry[];
  allEntries?: LogEntry[] | undefined;
  emptyText: string;
  renderEntry?: ((entry: LogEntry) => ReactNode) | undefined;
  searchQuery?: string | undefined;
  showPerformanceIcon?: boolean | undefined;
}

// Log 탭과 필터 탭이 같이 쓰는 로그 목록이에요. 펼침 상태와 맨 아래 스크롤을 여기서 들어요
export const LogList = ({
  logs,
  allEntries = logs,
  emptyText,
  renderEntry,
  searchQuery = "",
  showPerformanceIcon,
}: LogListProps) => {
  const colors = useThemeColors();
  const [expandedArgs, setExpandedArgs] = useState(new Set<string>());
  const listRef = useRef<NodesRef>(null);
  const follow = useFollowBottom({
    listRef,
    items: logs,
    allItems: allEntries,
  });

  // 검색어가 바뀌면 펼침 상태를 새로 시작해요(매치된 줄이 자동으로 펼쳐져요)
  useEffect(() => {
    setExpandedArgs(new Set());
  }, [searchQuery]);

  // A match deep inside the newest log can open far from where the list rests, so go to it
  const matchRef = useRef<NodesRef>(null);
  const lastLog = logs[logs.length - 1];
  const activePath = useMemo(
    () =>
      lastLog && !renderEntry
        ? getFirstMatchPath(lastLog, searchQuery)
        : undefined,
    [lastLog, renderEntry, searchQuery],
  );
  const hasActivePath = activePath !== undefined;
  // Only a new search scrolls, not a log that arrives during one
  useEffect(() => {
    if (!hasActivePath) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      alignNodeToTop(listRef.current, matchRef.current, () => cancelled).catch(
        () => {},
      );
    }, LAYOUT_DELAY);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const toggleArg = useCallback((key: string) => {
    setExpandedArgs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  return (
    <view
      className={"cp-logListWrapper"}
      bindlayoutchange={(e) => follow.onListHeightChange(e.detail.height)}
    >
      <list
        ref={listRef}
        scroll-orientation="vertical"
        className={"cp-logList"}
        preload-buffer-count={10}
        {...follow.listProps}
      >
        {logs.map((log, index) => (
          <list-item key={log.id} item-key={log.id}>
            <view
              {...(index === logs.length - 1 && { ref: follow.lastItemRef })}
              style={{ paddingTop: index === 0 ? `${TOOLBAR_SPACE}px` : "0px" }}
            >
              {renderEntry ? (
                renderEntry(log)
              ) : (
                <LogItem
                  log={log}
                  expandedArgs={expandedArgs}
                  toggleArg={toggleArg}
                  searchQuery={searchQuery}
                  showPerformanceIcon={showPerformanceIcon}
                  activePath={
                    index === logs.length - 1 ? activePath : undefined
                  }
                  activeRef={matchRef}
                />
              )}
            </view>
          </list-item>
        ))}
      </list>
      {/* A list-item cannot fill the height, so the empty text is overlaid on the list and centered */}
      {logs.length === 0 && (
        <view className={"cp-placeholder"} user-interaction-enabled={false}>
          <text
            className={"cp-placeholderText t4"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.disabled,
            }}
          >
            {emptyText}
          </text>
        </view>
      )}
      {follow.showJump && (
        <JumpToBottom newCount={follow.newCount} onTap={follow.jumpToBottom} />
      )}
    </view>
  );
};
