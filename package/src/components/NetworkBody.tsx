import { useMemo, useState } from "@lynx-js/react";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import { hasUnsafeNumber } from "../utils/formatBody";
import { isExpandable } from "../utils/inspectValue";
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
}

export const NetworkBody = ({
  body,
  searchQuery,
  activeOccurrence,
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
  return (
    <view>
      <HighlightText
        text={cut ? `${body.slice(0, TEXT_LIMIT)}…` : body}
        query={searchQuery}
        activeOccurrence={activeOccurrence}
        className={"np-bodyText t3"}
        style={{ fontWeight: fontWeight.regular, color: colors.fg.neutral }}
      />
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
