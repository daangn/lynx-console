import { type RefObject, useMemo, useState } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import { hasUnsafeNumber } from "../utils/formatBody";
import { isExpandable } from "../utils/inspectValue";
import { splitAtActiveLine } from "../utils/splitAtActiveLine";
import { HighlightText, textIncludes } from "./HighlightText";
import { ValueTree } from "./ValueTree";
import "./NetworkPanel.css";

const TEXT_LIMIT = 1000;

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

interface NetworkBodyProps {
  body: string;
  searchQuery: string;
  activeOccurrence: number;
  // Goes on the line that holds the active match, so search can scroll to it
  activeRef?: RefObject<NodesRef> | undefined;
}

export const NetworkBody = ({
  body,
  searchQuery,
  activeOccurrence,
  activeRef,
}: NetworkBodyProps) => {
  const colors = useThemeColors();
  const [expandedPaths, setExpandedPaths] = useState(new Set<string>());
  const [showAll, setShowAll] = useState(false);
  // Parsing rounds large numbers, so a body that has one shows as text
  const parsed = useMemo(() => {
    const value = parseJson(body);
    return hasUnsafeNumber(value) ? undefined : value;
  }, [body]);

  // Matches are counted in the full text, and a collapsed tree would hide them, so a body that matches shows as text
  const matched = textIncludes(body, searchQuery);

  if (!matched && isExpandable(parsed)) {
    return (
      <ValueTree
        value={parsed}
        path="body"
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
    );
  }

  const cut = !matched && !showAll && body.length > TEXT_LIMIT;
  const text = cut ? `${body.slice(0, TEXT_LIMIT)}…` : body;
  const split = splitAtActiveLine(text, searchQuery, activeOccurrence);
  const parts = split
    ? [
        { key: "before", text: split.before, occurrence: -1 },
        { key: "line", text: split.line, occurrence: split.lineOccurrence },
        { key: "after", text: split.after, occurrence: -1 },
      ]
    : [{ key: "line", text, occurrence: activeOccurrence }];
  return (
    <view>
      {parts.map(
        (part) =>
          part.text !== undefined && (
            <HighlightText
              key={part.key}
              text={part.text}
              query={searchQuery}
              activeOccurrence={part.occurrence}
              textRef={part.key === "line" ? activeRef : undefined}
              className={"np-bodyText t3"}
              style={{
                fontWeight: fontWeight.regular,
                color: colors.fg.neutral,
              }}
            />
          ),
      )}
      {cut && (
        <view className={"np-showMore"} bindtap={() => setShowAll(true)}>
          <text
            className={"t3"}
            style={{
              fontWeight: fontWeight.medium,
              color: colors.fg.neutralMuted,
            }}
          >
            Show more
          </text>
        </view>
      )}
    </view>
  );
};
