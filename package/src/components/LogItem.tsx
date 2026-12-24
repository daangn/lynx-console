import { memo, type RefObject, useMemo } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import {
  adaptStyleToTheme,
  fontWeight,
  type ThemeColors,
} from "../styles/theme";
import type { LogEntry, LogLevel } from "../types";
import { REPL_ECHO_FORMAT } from "../utils/consoleStyle";
import { formatTime } from "../utils/formatTime";
import {
  formatLeaf,
  getOpenedLabel,
  getPreview,
  isExpandable,
} from "../utils/inspectValue";
import { getSearchOpenKeys } from "../utils/logSearch";
import {
  getNetworkLogEntry,
  getPerformanceLogEntry,
} from "../utils/networkLog";
import { parseConsoleArgs } from "../utils/parseFormat";
import "./ConsolePanel.css";
import { Icon, type IconName } from "../icons/Icon";
import { NetworkLogRow } from "./NetworkLogRow";
import { PerformanceListItem } from "./PerformanceListItem";
import { ValueText, ValueTree } from "./ValueTree";

// Plain logs carry no mark, so the levels that need attention stand out
const LEVEL_ICONS: Partial<Record<LogLevel, IconName>> = {
  info: "info",
  warn: "warn",
  error: "error",
};

function getLevelColor(colors: ThemeColors, level: LogLevel): string {
  switch (level) {
    case "log":
      return colors.fg.neutralSubtle;
    case "info":
      return colors.palette.blue600;
    case "debug":
      return colors.palette.purple600;
    case "warn":
      return colors.palette.yellow600;
    case "error":
      return colors.palette.red600;
  }
}

function getLogItemBg(
  colors: ThemeColors,
  level: LogLevel,
): string | undefined {
  switch (level) {
    case "warn":
      return colors.palette.yellow100;
    case "error":
      return colors.palette.red100;
    default:
      return undefined;
  }
}

function getStringColor(colors: ThemeColors, level: LogLevel): string {
  switch (level) {
    case "warn":
      return colors.palette.yellow900;
    case "error":
      return colors.palette.red900;
    default:
      return colors.fg.neutral;
  }
}

function getPrimitiveColor(colors: ThemeColors, level: LogLevel): string {
  switch (level) {
    case "warn":
      return colors.palette.yellow900;
    case "error":
      return colors.palette.red900;
    default:
      return colors.palette.blue600;
  }
}

interface LogItemProps {
  log: LogEntry;
  expandedArgs: Set<string>;
  toggleArg: (key: string) => void;
  searchQuery?: string | undefined;
  // Tells performance entries apart from other rows. Off where every row is one
  showPerformanceIcon?: boolean | undefined;
  // Tree row the list scrolls to after a search, and the ref it takes
  activePath?: string | undefined;
  activeRef?: RefObject<NodesRef> | undefined;
}

// A single log row, shared by the Log tab and the filter tabs.
// Memoized so a new log does not re-render the rows already in the list
export const LogItem = memo(function LogItem({
  log,
  expandedArgs,
  toggleArg,
  searchQuery = "",
  showPerformanceIcon = true,
  activePath,
  activeRef,
}: LogItemProps) {
  const colors = useThemeColors();
  // A search opens the rows that lead to a match. Tapping one flips it from there
  const searchOpenKeys = useMemo(
    () => getSearchOpenKeys(log, searchQuery),
    [log, searchQuery],
  );
  const isOpen = (key: string) =>
    searchOpenKeys.has(key) !== expandedArgs.has(key);

  // Logs from the network monitor use the same UI as Network tab items
  const network = getNetworkLogEntry(log);
  if (network) {
    const key = `${log.id}-network`;
    return (
      <NetworkLogRow
        network={network}
        expanded={expandedArgs.has(key)}
        onToggle={() => toggleArg(key)}
        searchQuery={searchQuery}
      />
    );
  }

  // Logs from the performance monitor use the same UI as Perf tab items
  const perf = getPerformanceLogEntry(log);
  if (perf) {
    return (
      <PerformanceListItem
        perf={perf}
        path={`${log.id}-performance`}
        isExpanded={(key) => expandedArgs.has(key)}
        toggle={toggleArg}
        showIcon={showPerformanceIcon}
      />
    );
  }

  const renderArg = (
    arg: unknown,
    parentKey: string,
    level: LogLevel,
  ): React.ReactNode => {
    const key = parentKey;
    const isExpanded = isOpen(key);

    if (arg === null || arg === undefined) {
      return (
        <text
          className={"cp-argPrimitive t3"}
          style={{
            color: colors.fg.neutralSubtle,
            fontWeight: fontWeight.regular,
          }}
        >
          {String(arg)}
        </text>
      );
    }

    if (typeof arg === "string") {
      const MAX_LENGTH = 80;
      const shouldTruncate = arg.length > MAX_LENGTH;
      const strColor = getStringColor(colors, level);

      if (!shouldTruncate) {
        return (
          <text
            className={"cp-argString t3"}
            style={{ color: strColor, fontWeight: fontWeight.regular }}
          >
            {arg}
          </text>
        );
      }

      return (
        <view className={"cp-argObject"}>
          <view className={"cp-argObjectHeader"} bindtap={() => toggleArg(key)}>
            <Icon
              name={isExpanded ? "chevronDown" : "chevronRight"}
              color={colors.fg.neutralSubtle}
              size={12}
            />
            <text
              className={"cp-argString t3"}
              style={{ color: strColor, fontWeight: fontWeight.regular }}
            >
              {isExpanded ? arg : `${arg.slice(0, MAX_LENGTH)}...`}
            </text>
          </view>
        </view>
      );
    }

    if (typeof arg === "number" || typeof arg === "boolean") {
      return (
        <text
          className={"cp-argPrimitive t3"}
          style={{
            color: getPrimitiveColor(colors, level),
            fontWeight: fontWeight.regular,
          }}
        >
          {String(arg)}
        </text>
      );
    }

    if (isExpandable(arg)) {
      return (
        <view className={"cp-argObjectHeader"} bindtap={() => toggleArg(key)}>
          <Icon
            name={isExpanded ? "chevronDown" : "chevronRight"}
            color={colors.fg.neutralSubtle}
            size={12}
          />
          <ValueText
            segments={
              isExpanded ? getOpenedLabel(arg, "default") : getPreview(arg)
            }
            singleLine={!isExpanded}
            searchQuery={searchQuery}
          />
        </view>
      );
    }

    return (
      <text
        className={"cp-argPrimitive t3"}
        style={{
          color: getPrimitiveColor(colors, level),
          fontWeight: fontWeight.regular,
        }}
      >
        {formatLeaf(arg).text}
      </text>
    );
  };

  const { segments, rest } = parseConsoleArgs(log.args);
  const isReplEcho = log.args[0] === REPL_ECHO_FORMAT;
  const baseTextStyle = {
    color: getStringColor(colors, log.level),
    fontWeight: fontWeight.regular,
  };
  const wrap = (key: string, content: React.ReactNode) => (
    <view
      key={key}
      className={"cp-logArgItem"}
      style={{ fontWeight: fontWeight.regular }}
    >
      {content}
    </view>
  );

  // An opened object spans the full width below the line instead of squeezing in next to the text
  const openedArgs = [
    ...segments.map((seg, index) => ({
      key: `${log.id}-seg-${index.toString()}`,
      value: seg.type === "arg" ? seg.value : undefined,
    })),
    ...rest.map((value, index) => ({
      key: `${log.id}-rest-${index.toString()}`,
      value,
    })),
  ].filter(({ key }) => isOpen(key));
  const levelIcon = LEVEL_ICONS[log.level];

  return (
    <view
      className={"cp-logItem"}
      style={{ backgroundColor: getLogItemBg(colors, log.level) }}
    >
      <view className={"cp-logItemRow"}>
        {levelIcon && (
          <view className={"cp-logLevelIcon"}>
            <Icon
              name={levelIcon}
              color={getLevelColor(colors, log.level)}
              size={14}
            />
          </view>
        )}
        <view
          className={"cp-logArgsContainer"}
          // Keeps the prompt icon on the first line of long code
          style={{ flexWrap: isReplEcho ? "nowrap" : "wrap" }}
        >
          {segments.map((seg, index) => {
            const key = `${log.id}-seg-${index.toString()}`;
            // The `>` of an echoed code line is drawn with the same icon as the input, not as text
            if (isReplEcho && index === 0) {
              return (
                <view key={key} className={"cp-replEchoPrompt"}>
                  <Icon
                    name="chevronRight"
                    color={colors.fg.neutralSubtle}
                    size={12}
                  />
                </view>
              );
            }
            return wrap(
              key,
              seg.type === "text" ? (
                <text
                  className={"cp-argString t3"}
                  style={{
                    ...baseTextStyle,
                    ...adaptStyleToTheme(seg.style, colors),
                  }}
                >
                  {seg.text}
                </text>
              ) : (
                renderArg(seg.value, key, log.level)
              ),
            );
          })}
          {rest.map((arg, index) => {
            const key = `${log.id}-rest-${index.toString()}`;
            return wrap(key, renderArg(arg, key, log.level));
          })}
        </view>
        <text
          className={"cp-logTime"}
          style={{
            fontWeight: fontWeight.regular,
            color: colors.fg.placeholder,
          }}
        >
          {formatTime(log.timestamp)}
        </text>
      </view>
      {openedArgs.map(
        ({ key, value }) =>
          isExpandable(value) && (
            <view key={key} className={"cp-logTree"}>
              <ValueTree
                value={value}
                path={key}
                isExpanded={isOpen}
                toggle={toggleArg}
                search={{ query: searchQuery, activePath, activeRef }}
              />
            </view>
          ),
      )}
    </view>
  );
});
