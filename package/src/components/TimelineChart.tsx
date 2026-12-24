import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import { formatTick, getTicks } from "../utils/performanceDetails";
import "./TimelineChart.css";

export interface TimelineChartRow {
  key: string;
  label: string;
  labelColor: string;
  /** Text at the right end */
  value: string;
  valueColor: string;
  bold?: boolean;
  /** Milliseconds from the start of the scale */
  start: number;
  end: number;
  color: string;
  /** Marks a bar that goes on past the end of the scale */
  cut?: boolean;
  onTap?: () => void;
  selected?: boolean;
}

interface TimelineChartProps {
  /** Length of the scale (ms) */
  total: number;
  // Left out when there is only one color to explain
  legend: { label: string; color: string }[];
  rows: TimelineChartRow[];
  /** Which half this is when the chart is cut in two. The bottom half has no tick labels */
  half?: "top" | "bottom" | undefined;
}

/** Bars along a time scale, shared by the Network and Perf tabs */
export const TimelineChart = ({
  total,
  legend,
  rows,
  half,
}: TimelineChartProps) => {
  const colors = useThemeColors();
  const percent = (ms: number) =>
    `${(total > 0 ? (ms / total) * 100 : 0).toFixed(2)}%`;
  const slashStyle = { backgroundColor: colors.palette.gray100 };

  return (
    <view>
      {legend.length > 1 && (
        <view className={"tc-legend"}>
          {legend.map(({ label, color }) => (
            <view key={label} className={"tc-legendItem"}>
              <view
                className={"tc-legendDot"}
                style={{ backgroundColor: color }}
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
      <view className={half ? `tc-chart tc-chart--${half}` : "tc-chart"}>
        <view className={"tc-grid"}>
          {getTicks(total).map((tick) => (
            <view
              key={tick.toString()}
              className={"tc-tick"}
              style={{ left: percent(tick) }}
            >
              {half !== "bottom" && (
                <text
                  className={"tc-tickLabel t1"}
                  style={{
                    fontWeight: fontWeight.regular,
                    color: colors.fg.placeholder,
                  }}
                >
                  {formatTick(tick)}
                </text>
              )}
              <view
                className={"tc-tickLine"}
                style={{ backgroundColor: colors.stroke.neutralWeak }}
              />
            </view>
          ))}
        </view>
        {rows.map((row) => (
          <view
            key={row.key}
            className={row.onTap ? "tc-row tc-row--tappable" : "tc-row"}
            style={{
              // Translucent, so the grid lines stay visible
              backgroundColor: row.selected
                ? colors.stroke.neutralSubtle
                : undefined,
            }}
            bindtap={row.onTap}
          >
            <text
              className={"tc-label t1"}
              text-maxline="1"
              style={{
                fontWeight: fontWeight.regular,
                color: row.labelColor,
              }}
            >
              {row.label}
            </text>
            <view className={"tc-track"}>
              <view
                className={"tc-bar"}
                style={{
                  // Late bars are placed from the right, so the thinnest ones stay inside
                  ...(row.start > total / 2
                    ? { right: percent(total - row.end) }
                    : { left: percent(row.start) }),
                  width: percent(row.end - row.start),
                  backgroundColor: row.color,
                }}
              >
                {row.cut && (
                  <>
                    <view
                      className={"tc-slash tc-slash--first"}
                      style={slashStyle}
                    />
                    <view className={"tc-slash"} style={slashStyle} />
                  </>
                )}
              </view>
            </view>
            <text
              className={"tc-value t1"}
              style={{
                fontWeight: row.bold ? fontWeight.bold : fontWeight.regular,
                color: row.valueColor,
              }}
            >
              {row.value}
            </text>
          </view>
        ))}
      </view>
    </view>
  );
};
