import type { RefObject } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, type ThemeColors } from "../styles/theme";
import {
  formatLeaf,
  getChildCount,
  getChildren,
  getOpenedLabel,
  getPreview,
  isExpandable,
  LONG_TEXT,
  PAGE_SIZE,
  type ValueChild,
  type ValueSegment,
  type ValueTone,
} from "../utils/inspectValue";
import { splitHighlight } from "./HighlightText";
import "./ValueTree.css";

const INDENT = 14;

const getLeaf = ({ value, raw }: ValueChild): ValueSegment =>
  raw ? { text: String(value), tone: "muted" } : formatLeaf(value);

const isLong = (leaf: ValueSegment): boolean => leaf.text.length > LONG_TEXT;

const canOpen = (child: ValueChild): boolean =>
  isExpandable(child.value) || isLong(getLeaf(child));

const getToneColor = (colors: ThemeColors, tone: ValueTone): string => {
  switch (tone) {
    case "key":
    case "muted":
      return colors.fg.neutralSubtle;
    case "number":
      return colors.palette.blue600;
    case "default":
      return colors.fg.neutral;
  }
};

interface ValueTextProps {
  segments: ValueSegment[];
  singleLine?: boolean;
  searchQuery?: string | undefined;
}

export const ValueText = ({
  segments,
  singleLine = false,
  searchQuery = "",
}: ValueTextProps) => {
  const colors = useThemeColors();
  return (
    <text
      className={singleLine ? "vt-text vt-text--single t3" : "vt-text t3"}
      text-maxline={singleLine ? "1" : undefined}
      style={{ color: colors.fg.neutral, fontWeight: fontWeight.regular }}
    >
      {segments.flatMap((segment, index) =>
        splitHighlight(segment.text, searchQuery).map((part, partIndex) => (
          // Nested text does not inherit the font size on Android
          <text
            key={`${index.toString()}-${partIndex.toString()}`}
            className={"t3"}
            style={
              part.match
                ? {
                    backgroundColor: colors.highlight.matchBg,
                    color: colors.highlight.matchText,
                    fontWeight: fontWeight.bold,
                  }
                : { color: getToneColor(colors, segment.tone) }
            }
          >
            {part.text}
          </text>
        )),
      )}
    </text>
  );
};

export interface TreeSearch {
  query: string;
  // Key of the row to scroll to, and the ref that row takes
  activePath?: string | undefined;
  activeRef?: RefObject<NodesRef> | undefined;
}

interface ExpansionProps {
  // Prefix of the keys that track which nodes are open
  path: string;
  isExpanded: (key: string) => boolean;
  toggle: (key: string) => void;
  search?: TreeSearch | undefined;
}

interface ValueTreeProps extends ExpansionProps {
  value: object;
  depth?: number;
  // Drops the arrow column when no row at this level can open
  hideEmptyGutter?: boolean;
}

/** Children of a container, one per row. Nested containers open and close on their own. */
export const ValueTree = ({
  value,
  path,
  isExpanded,
  toggle,
  search,
  depth = 0,
  hideEmptyGutter = false,
}: ValueTreeProps) => {
  const colors = useThemeColors();
  const total = getChildCount(value);

  let limit = PAGE_SIZE;
  while (limit < total && isExpanded(`${path}#${limit}`)) limit += PAGE_SIZE;
  const children = getChildren(value, limit);
  const paddingLeft = `${depth * INDENT}px`;
  const gutter = !hideEmptyGutter || children.some(canOpen);

  if (total === 0) {
    return (
      <view className={"vt-row"} style={{ paddingLeft }}>
        {gutter && <view className={"vt-arrow"} />}
        <ValueText segments={[{ text: "Empty", tone: "muted" }]} />
      </view>
    );
  }

  return (
    <view>
      {children.map((child) => (
        <ValueNode
          key={child.id}
          child={child}
          path={`${path}/${child.id}`}
          isExpanded={isExpanded}
          toggle={toggle}
          search={search}
          depth={depth}
          gutter={gutter}
        />
      ))}
      {total > limit && (
        <view
          className={"vt-row"}
          style={{ paddingLeft }}
          bindtap={() => toggle(`${path}#${limit}`)}
        >
          {gutter && <view className={"vt-arrow"} />}
          <text
            className={"vt-text t3"}
            style={{
              color: colors.fg.neutralMuted,
              fontWeight: fontWeight.medium,
            }}
          >
            {`Show more (${total - limit})`}
          </text>
        </view>
      )}
    </view>
  );
};

interface ValueNodeProps extends ExpansionProps {
  child: ValueChild;
  depth: number;
  gutter: boolean;
}

const ValueNode = ({
  child,
  path,
  isExpanded,
  toggle,
  search,
  depth,
  gutter,
}: ValueNodeProps) => {
  const colors = useThemeColors();
  const { label, value } = child;
  const container = isExpandable(value);
  const leaf = container ? null : getLeaf(child);
  const long = leaf !== null && isLong(leaf);
  const canToggle = container || long;
  const open = canToggle && isExpanded(path);

  const segments: ValueSegment[] =
    label === undefined
      ? []
      : [
          { text: label, tone: "key" },
          { text: ": ", tone: "default" },
        ];
  if (container) {
    if (open) segments.push(...getOpenedLabel(value, "muted"));
    else segments.push(...getPreview(value));
  } else if (leaf) {
    segments.push(
      long && !open
        ? { text: `${leaf.text.slice(0, LONG_TEXT)}…`, tone: leaf.tone }
        : leaf,
    );
  }

  return (
    <view>
      <view
        ref={path === search?.activePath ? search.activeRef : undefined}
        className={"vt-row"}
        style={{ paddingLeft: `${depth * INDENT}px` }}
        bindtap={() => {
          if (canToggle) toggle(path);
        }}
      >
        {gutter && (
          <view className={"vt-arrow"}>
            {canToggle && (
              <Icon
                name={open ? "chevronDown" : "chevronRight"}
                color={colors.fg.neutralSubtle}
                size={12}
              />
            )}
          </view>
        )}
        <ValueText
          segments={segments}
          singleLine={container && !open}
          searchQuery={search?.query}
        />
      </view>
      {container && open && (
        <ValueTree
          value={value}
          path={path}
          isExpanded={isExpanded}
          toggle={toggle}
          search={search}
          depth={depth + 1}
        />
      )}
    </view>
  );
};
