import { type ReactNode, useState } from "@lynx-js/react";
import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, type ThemeColors } from "../styles/theme";
import type { PerformanceEntryData } from "../types";
import { formatTime } from "../utils/formatTime";
import { isExpandable } from "../utils/inspectValue";
import {
  type EntryMetric,
  formatMs,
  formatTick,
  getDetails,
  getMetrics,
  getSubject,
  getSummary,
  getTicks,
  getTimeline,
  isFailedEntry,
  type Timeline,
  type TimelineRow,
  type TimingSource,
} from "../utils/performanceDetails";
import { CopyButton } from "./CopyButton";
import { DetailTabs } from "./DetailTabs";
import { NetworkTableRow } from "./NetworkTableRow";
import { ValueTree } from "./ValueTree";
import "./NetworkPanel.css";
import "./PerformanceListItem.css";

const SOURCES: { source: TimingSource; label: string }[] = [
  { source: "engine", label: "Engine" },
  { source: "background", label: "Background thread" },
  { source: "framework", label: "Framework" },
  { source: "platform", label: "Platform" },
];

const getSourceColor = (
  colors: ThemeColors,
  source: TimelineRow["source"],
): string => {
  switch (source) {
    case "engine":
      return colors.palette.blue600;
    case "background":
      return colors.palette.purple600;
    case "framework":
      return colors.palette.green600;
    case "platform":
      return colors.palette.yellow600;
    case "gap":
      return colors.palette.gray400;
  }
};

interface SectionProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

const Section = ({ title, action, children }: SectionProps) => {
  const colors = useThemeColors();
  return (
    <view>
      <view className={"np-detailSectionHeader"}>
        <text
          className={"np-detailSectionTitle t3"}
          style={{ fontWeight: fontWeight.bold, color: colors.fg.neutral }}
        >
          {title}
        </text>
        {action}
      </view>
      <view
        className={"np-dataBox"}
        style={{ backgroundColor: colors.palette.gray100 }}
      >
        {children}
      </view>
    </view>
  );
};

const Metrics = ({ metrics }: { metrics: EntryMetric[] }) => {
  const colors = useThemeColors();
  return (
    <view className={"np-table"}>
      {metrics.map(({ key, label, duration, from }) => (
        <view key={key} className={"pp-metric"}>
          <text
            className={"np-tableKey t3"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.neutralSubtle,
            }}
          >
            {label}
          </text>
          <text
            className={"pp-metricValue t3"}
            style={{ fontWeight: fontWeight.regular, color: colors.fg.neutral }}
          >
            {formatMs(duration)}
          </text>
          <text
            className={"pp-metricFrom t1"}
            text-maxline="1"
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.placeholder,
            }}
          >
            {from ? `from ${from}` : ""}
          </text>
        </view>
      ))}
    </view>
  );
};

const Waterfall = ({ timeline }: { timeline: Timeline }) => {
  const colors = useThemeColors();
  const { start, end, rows } = timeline;
  const total = end - start;
  const percent = (ms: number) =>
    `${(total > 0 ? (ms / total) * 100 : 0).toFixed(2)}%`;
  const legend = SOURCES.filter(({ source }) =>
    rows.some((row) => row.source === source),
  );

  return (
    <view>
      {legend.length > 1 && (
        <view className={"pp-legend"}>
          {legend.map(({ source, label }) => (
            <view key={source} className={"pp-legendItem"}>
              <view
                className={"pp-legendDot"}
                style={{ backgroundColor: getSourceColor(colors, source) }}
              />
              <text
                className={"t1"}
                style={{
                  fontWeight: fontWeight.regular,
                  color: colors.fg.neutralSubtle,
                }}
              >
                {label}
              </text>
            </view>
          ))}
        </view>
      )}
      <view className={"pp-timeline"}>
        <view className={"pp-grid"}>
          {getTicks(total).map((tick) => (
            <view
              key={tick.toString()}
              className={"pp-tick"}
              style={{ left: percent(tick) }}
            >
              <text
                className={"pp-tickLabel t1"}
                style={{
                  fontWeight: fontWeight.regular,
                  color: colors.fg.placeholder,
                }}
              >
                {formatTick(tick)}
              </text>
              <view
                className={"pp-tickLine"}
                style={{ backgroundColor: colors.stroke.neutralWeak }}
              />
            </view>
          ))}
        </view>
        {rows.map((row) => (
          <view key={row.key} className={"pp-stage"}>
            <text
              className={"pp-stageLabel t1"}
              text-maxline="1"
              style={{
                fontWeight: fontWeight.regular,
                color:
                  row.source === "gap"
                    ? colors.fg.placeholder
                    : colors.fg.neutralMuted,
              }}
            >
              {row.label}
            </text>
            <view className={"pp-track"}>
              <view
                className={"pp-bar"}
                style={{
                  // Late bars are placed from the right, so the thinnest ones stay inside
                  ...(row.start - start > total / 2
                    ? { right: percent(end - row.end) }
                    : { left: percent(row.start - start) }),
                  width: percent(row.end - row.start),
                  backgroundColor: getSourceColor(colors, row.source),
                }}
              />
            </view>
            <text
              className={"pp-stageValue t1"}
              style={{
                fontWeight: fontWeight.regular,
                color: colors.fg.neutralSubtle,
              }}
            >
              {/* A moment has no length, so it says when it happened */}
              {row.moment
                ? `@${formatMs(row.start - start)}`
                : formatMs(row.end - row.start)}
            </text>
          </view>
        ))}
      </view>
    </view>
  );
};

interface PerformanceListItemProps {
  perf: PerformanceEntryData;
  // Prefix of the keys that track what is open in this row
  path: string;
  isExpanded: (key: string) => boolean;
  toggle: (key: string) => void;
}

/** A performance entry, shared by the All and Perf tabs */
export const PerformanceListItem = ({
  perf,
  path,
  isExpanded,
  toggle,
  showIcon,
}: PerformanceListItemProps & { showIcon: boolean }) => {
  const colors = useThemeColors();
  const summary = getSummary(perf);
  const failed = isFailedEntry(perf);

  return (
    <view>
      <view
        className={"pp-row"}
        style={{ backgroundColor: failed ? colors.palette.red100 : undefined }}
        bindtap={() => toggle(path)}
      >
        {showIcon && (
          <Icon
            name="performance"
            size={14}
            color={failed ? colors.palette.red600 : colors.fg.neutralSubtle}
          />
        )}
        <text
          className={"pp-title t3"}
          text-maxline="1"
          style={{ fontWeight: fontWeight.regular, color: colors.fg.neutral }}
        >
          {perf.name}
        </text>
        {summary && (
          <text
            className={"pp-summary t1"}
            style={{
              fontWeight: fontWeight.regular,
              color: failed ? colors.palette.red600 : colors.fg.neutralSubtle,
            }}
          >
            {summary}
          </text>
        )}
        <text
          className={"pp-time t1"}
          style={{
            fontWeight: fontWeight.regular,
            color: colors.fg.placeholder,
          }}
        >
          {formatTime(perf.timestamp)}
        </text>
      </view>
      {isExpanded(path) && (
        <PerformanceDetails
          perf={perf}
          path={path}
          isExpanded={isExpanded}
          toggle={toggle}
        />
      )}
    </view>
  );
};

type PerformanceTab = "timeline" | "details" | "raw";

const PerformanceDetails = ({
  perf,
  path,
  isExpanded,
  toggle,
}: PerformanceListItemProps) => {
  const colors = useThemeColors();
  const [selected, setSelected] = useState<PerformanceTab | null>(null);
  const subject = getSubject(perf);
  const metrics = getMetrics(perf);
  const timeline = getTimeline(perf);
  const details = getDetails(perf);
  const { rawEntry } = perf;

  const tabs: { tab: PerformanceTab; label: string }[] = [];
  if (timeline || metrics.length > 0) {
    tabs.push({ tab: "timeline", label: "Timeline" });
  }
  if (details.length > 0) tabs.push({ tab: "details", label: "Details" });
  if (isExpandable(rawEntry)) tabs.push({ tab: "raw", label: "Raw" });
  const activeTab = selected ?? tabs[0]?.tab;
  if (activeTab === undefined) return null;

  return (
    <view className={"np-detailsContainer"}>
      {subject && (
        <text
          className={"np-url t3"}
          style={{
            fontWeight: fontWeight.regular,
            color: colors.fg.neutralSubtle,
          }}
        >
          {subject}
        </text>
      )}
      <DetailTabs tabs={tabs} activeTab={activeTab} onSelectTab={setSelected} />
      <view className={"np-tabContent"}>
        {activeTab === "timeline" && (
          <>
            {metrics.length > 0 && (
              <Section title="Metrics">
                <Metrics metrics={metrics} />
              </Section>
            )}
            {timeline && (
              <Section title="Timeline">
                <Waterfall timeline={timeline} />
              </Section>
            )}
          </>
        )}
        {activeTab === "details" && (
          <Section title="Details">
            <view className={"np-table"}>
              {details.map(([name, value], index) => (
                <NetworkTableRow
                  key={`${index.toString()}-${name}`}
                  name={name}
                  value={value}
                />
              ))}
            </view>
          </Section>
        )}
        {activeTab === "raw" && isExpandable(rawEntry) && (
          <Section
            title="Entry"
            action={
              <CopyButton
                label="Copy"
                getText={() => JSON.stringify(rawEntry, null, 2)}
              />
            }
          >
            <ValueTree
              value={rawEntry}
              path={`${path}-raw`}
              isExpanded={isExpanded}
              toggle={toggle}
              hideEmptyGutter
            />
          </Section>
        )}
      </view>
    </view>
  );
};
