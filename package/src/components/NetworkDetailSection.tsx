import { type RefObject, useMemo } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { matchNode } from "../hooks/useNetworkSearch";
import { useThemeColors } from "../styles/ThemeContext";
import { textStyle } from "../styles/theme";
import { formatResponseBody } from "../utils/formatBody";
import { CopyButton } from "./CopyButton";
import { NetworkBody } from "./NetworkBody";
import { NetworkTableRow } from "./NetworkTableRow";
import { DataBox, SectionTitle } from "./Section";
import "./NetworkPanel.css";

interface NetworkDetailSectionProps {
  section: "request" | "response";
  headers?: Record<string, string> | undefined;
  body?: string | undefined;
  error?: string | undefined;
  highlightQuery?: string | undefined;
  // 이 항목 안에서 nodeKey에 해당하는 노드의 활성 매치 등장 순번(없으면 -1)
  getActiveOccurrence?: ((nodeKey: string) => number) | undefined;
  // 활성 매치 노드면 스크롤용 ref를 돌려준다(아니면 undefined)
  getNodeRef?:
    | ((nodeKey: string) => RefObject<NodesRef> | undefined)
    | undefined;
}

export const NetworkDetailSection = ({
  section,
  headers = {},
  body: rawBody = "",
  error = "",
  highlightQuery = "",
  getActiveOccurrence = () => -1,
  getNodeRef = () => undefined,
}: NetworkDetailSectionProps) => {
  const colors = useThemeColors();
  const body = useMemo(
    () =>
      section === "response" ? formatResponseBody(rawBody, headers) : rawBody,
    [section, rawBody, headers],
  );

  // 헤더 행 안의 key 또는 value가 활성 매치면 그 행에 스크롤 ref를 단다
  const rowRef = (name: string) =>
    getNodeRef(matchNode.headerKey(section, name)) ??
    getNodeRef(matchNode.headerValue(section, name));

  const headerEntries = Object.entries(headers);

  return (
    <>
      {/* Body */}
      <view>
        <SectionTitle
          title="Body"
          action={body && <CopyButton label="Copy" getText={() => body} />}
        />
        {error && (
          <text
            className={"np-errorText t3"}
            style={{
              ...textStyle(colors.palette.red600),
              backgroundColor: colors.palette.red100,
            }}
          >
            {error}
          </text>
        )}
        {body && (
          <DataBox>
            <NetworkBody
              body={body}
              searchQuery={highlightQuery}
              activeOccurrence={getActiveOccurrence(matchNode.body(section))}
              activeRef={getNodeRef(matchNode.body(section))}
            />
          </DataBox>
        )}
        {!error && !body && (
          <text
            className={"np-emptyText t3"}
            style={textStyle(colors.fg.disabled)}
          >
            No body
          </text>
        )}
      </view>

      {/* Headers */}
      <view>
        <SectionTitle title="Headers" />
        {headerEntries.length > 0 ? (
          <DataBox className={"np-table s-col"}>
            {headerEntries.map(([key, value]) => (
              <view key={key} ref={rowRef(key)}>
                <NetworkTableRow
                  name={key}
                  value={value}
                  searchQuery={highlightQuery}
                  activeNameOccurrence={getActiveOccurrence(
                    matchNode.headerKey(section, key),
                  )}
                  activeValueOccurrence={getActiveOccurrence(
                    matchNode.headerValue(section, key),
                  )}
                />
              </view>
            ))}
          </DataBox>
        ) : (
          <text
            className={"np-emptyText t3"}
            style={textStyle(colors.fg.disabled)}
          >
            No headers
          </text>
        )}
      </view>
    </>
  );
};
