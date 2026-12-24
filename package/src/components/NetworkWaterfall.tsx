import { type ReactNode, useEffect, useMemo, useRef } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import { textStyle } from "../styles/theme";
import type { NetworkEntry } from "../types";
import {
  formatDuration,
  getPathColor,
  getShortPath,
  isFailed,
  isSlow,
} from "../utils/networkFormat";
import {
  getNetworkWaterfall,
  type WaterfallRow,
} from "../utils/networkWaterfall";
import { TOOLBAR_SPACE } from "./FloatingToolbar";
import { DataBox, SectionTitle } from "./Section";
import { TimelineChart } from "./TimelineChart";
import "./NetworkPanel.css";

type RowKind = "chained" | "other" | "failed";

const LEGEND: { kind: RowKind; label: string }[] = [
  { kind: "chained", label: "Sequential" },
  { kind: "other", label: "Other" },
  { kind: "failed", label: "Failed" },
];

const getKind = ({ network, chained }: WaterfallRow): RowKind => {
  if (isFailed(network)) return "failed";
  return chained ? "chained" : "other";
};

interface NetworkWaterfallProps {
  networks: NetworkEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  renderItem: (network: NetworkEntry) => ReactNode;
}

/** When the first requests were called and how long they took. The tapped one opens below its row */
export const NetworkWaterfall = ({
  networks,
  selectedId,
  onSelect,
  renderItem,
}: NetworkWaterfallProps) => {
  // Never part of the first screen, so the main thread does not need this code. Keep the check in here:
  // around <NetworkWaterfall> it would also drop the code that creates these elements with their class names
  if (!__BACKGROUND__) return null;

  const colors = useThemeColors();
  const { total, rows } = useMemo(
    () =>
      getNetworkWaterfall(
        networks,
        globalThis.__LYNX_CONSOLE__?.state?.networksStartTime,
      ),
    [networks],
  );
  const openIndex = rows.findIndex(({ network }) => network.id === selectedId);

  // When a request further up closes, the tapped row moves up with it and may leave the view
  const anchorRef = useRef<NodesRef>(null);
  const lastOpenIndex = useRef(openIndex);
  useEffect(() => {
    const last = lastOpenIndex.current;
    lastOpenIndex.current = openIndex;
    if (last === -1 || openIndex <= last) return;
    anchorRef.current
      ?.invoke({
        method: "scrollIntoView",
        params: {
          scrollIntoViewOptions: { behavior: "smooth", block: "start" },
        },
        fail: () => {},
      })
      .exec();
  }, [openIndex]);

  const kindColors: Record<RowKind, string> = {
    chained: colors.palette.blue600,
    other: colors.palette.gray400,
    failed: colors.palette.red600,
  };

  if (rows.length === 0) {
    return (
      <view className={"s-center s-grow"}>
        <text className={"t4"} style={textStyle(colors.fg.disabled)}>
          Nothing to chart from the first 3 seconds
        </text>
      </view>
    );
  }

  const laterCount = networks.length - rows.length;
  const legend = LEGEND.filter(({ kind }) =>
    rows.some((row) => getKind(row) === kind),
  ).map(({ kind, label }) => ({ label, color: kindColors[kind] }));
  const chartRows = rows.map((row, index) => {
    const { network, start, end, cut } = row;
    const slow = isSlow(network);
    return {
      key: network.id,
      label: getShortPath(network.url),
      labelColor: getPathColor(colors, network),
      value: formatDuration(network.duration),
      valueColor: slow ? colors.fg.neutral : colors.fg.neutralSubtle,
      bold: slow,
      start,
      end,
      cut,
      color: kindColors[getKind(row)],
      selected: index === openIndex,
      onTap: () => onSelect(network.id),
    };
  });
  // The chart is cut below the open row. Nothing is left to cut off after the last one
  const open = rows[openIndex];
  const isCut = open !== undefined && openIndex < rows.length - 1;

  return (
    <scroll-view className={"s-grow"} scroll-orientation="vertical">
      <view style={{ paddingTop: `${TOOLBAR_SPACE}px` }}>
        <view className={"np-chartSection"}>
          <SectionTitle title="Timeline" />
          <DataBox className={isCut ? "np-chartBox--top" : ""}>
            <TimelineChart
              total={total}
              legend={legend}
              rows={isCut ? chartRows.slice(0, openIndex + 1) : chartRows}
              half={isCut ? "top" : undefined}
            />
          </DataBox>
        </view>
        {open && (
          <view className={"np-chartDetail"}>
            <view
              ref={anchorRef}
              className={"np-chartAnchor"}
              flatten={false}
            />
            {renderItem(open.network)}
          </view>
        )}
        <view className={"np-chartSection"}>
          {isCut && (
            <DataBox className={"np-chartBox--bottom"}>
              <TimelineChart
                total={total}
                legend={[]}
                rows={chartRows.slice(openIndex + 1)}
                half="bottom"
              />
            </DataBox>
          )}
          {laterCount > 0 && (
            <text
              className={"np-chartNote t1"}
              style={textStyle(colors.fg.placeholder)}
            >
              {laterCount === 1
                ? "1 later request is in the list"
                : `${laterCount} later requests are in the list`}
            </text>
          )}
        </view>
      </view>
    </scroll-view>
  );
};
