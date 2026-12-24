import { type RefObject, useMemo, useState } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { matchNode } from "../hooks/useNetworkSearch";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import { formatResponseBody } from "../utils/formatBody";
import { CopyButton } from "./CopyButton";
import { NetworkBody } from "./NetworkBody";
import { NetworkTableRow } from "./NetworkTableRow";
import "./NetworkPanel.css";
import { Icon } from "../icons/Icon";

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
  const [showLogConfirm, setShowLogConfirm] = useState(false);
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
        <view className={"np-detailSectionHeader"}>
          <text
            className={"np-detailSectionTitle t3"}
            style={{ fontWeight: fontWeight.bold, color: colors.fg.neutral }}
          >
            Body
          </text>
          {body && (
            <view className={"np-bodyActions"}>
              <CopyButton label="Copy" getText={() => body} />
              <view
                className={"np-logButton"}
                style={{ backgroundColor: colors.bg.neutralWeak }}
                bindtap={() => {
                  console.log(`[lynx-console] ${section} body:`, body);
                  setShowLogConfirm(true);
                  setTimeout(() => setShowLogConfirm(false), 5000);
                }}
              >
                <Icon
                  name="terminal"
                  color={
                    showLogConfirm
                      ? colors.palette.green600
                      : colors.fg.neutralMuted
                  }
                  size={12}
                />
                <text
                  className={"t1"}
                  style={{
                    color: showLogConfirm
                      ? colors.palette.green600
                      : colors.fg.neutralMuted,
                    fontWeight: fontWeight.medium,
                  }}
                >
                  {showLogConfirm ? "Printed" : "Print to console"}
                </text>
              </view>
            </view>
          )}
        </view>
        {error && (
          <text
            className={"np-errorText t3"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.palette.red600,
              backgroundColor: colors.palette.red100,
            }}
          >
            {error}
          </text>
        )}
        {body && (
          <view
            className={"np-dataBox"}
            style={{ backgroundColor: colors.palette.gray100 }}
          >
            <NetworkBody
              body={body}
              searchQuery={highlightQuery}
              activeOccurrence={getActiveOccurrence(matchNode.body(section))}
              activeRef={getNodeRef(matchNode.body(section))}
            />
          </view>
        )}
        {!error && !body && (
          <text
            className={"np-emptyText t3"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.disabled,
            }}
          >
            No body
          </text>
        )}
      </view>

      {/* Headers */}
      <view>
        <view className={"np-detailSectionHeader"}>
          <text
            className={"t3"}
            style={{ fontWeight: fontWeight.bold, color: colors.fg.neutral }}
          >
            Headers
          </text>
        </view>
        {headerEntries.length > 0 ? (
          <view
            className={"np-dataBox np-table"}
            style={{ backgroundColor: colors.palette.gray100 }}
          >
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
          </view>
        ) : (
          <text
            className={"np-emptyText t3"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.disabled,
            }}
          >
            No headers
          </text>
        )}
      </view>
    </>
  );
};
