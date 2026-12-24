import type { RefObject } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { matchNode, type NetworkTab } from "../hooks/useNetworkSearch";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { NetworkEntry } from "../types";
import { formatTime } from "../utils/formatTime";
import {
  extractPath,
  formatDuration,
  getItemBg,
  getMethodColor,
  getPathColor,
  getStatusCodeColor,
  getStatusText,
  isSlow,
  TABS,
} from "../utils/networkFormat";
import { toCurl } from "../utils/toCurl";
import { CopyButton } from "./CopyButton";
import { DetailTabs } from "./DetailTabs";
import { HighlightText } from "./HighlightText";
import { NetworkDetailSection } from "./NetworkDetailSection";
import { NetworkGeneralSection } from "./NetworkGeneralSection";
import "./NetworkPanel.css";

interface NetworkListItemProps {
  network: NetworkEntry;
  expanded: boolean;
  onToggle: () => void;
  activeTab: NetworkTab;
  searchQuery: string;
  onSelectTab: (tab: NetworkTab) => void;
  // nodeKey 단위 접근자(항목 id는 부모에서 미리 바인딩됨)
  getActiveOccurrence: (nodeKey: string) => number;
  getNodeRef: (nodeKey: string) => RefObject<NodesRef> | undefined;
}

export const NetworkListItem = ({
  network,
  expanded,
  onToggle,
  activeTab,
  searchQuery,
  onSelectTab,
  getActiveOccurrence,
  getNodeRef,
}: NetworkListItemProps) => {
  const colors = useThemeColors();

  return (
    <view className={"np-item"}>
      <view
        className={"np-itemRow"}
        style={{ backgroundColor: getItemBg(colors, network) }}
        bindtap={onToggle}
      >
        <text
          className={"np-statusCode t3"}
          style={{
            fontWeight: fontWeight.regular,
            color: getStatusCodeColor(colors, network),
          }}
        >
          {getStatusText(network)}
        </text>
        <text
          className={"np-method t3"}
          style={{
            fontWeight: fontWeight.bold,
            color: getMethodColor(colors, network.method),
          }}
        >
          {network.method}
        </text>
        <HighlightText
          text={extractPath(network.url)}
          query={searchQuery}
          className={"np-path t3"}
          singleLine
          style={{
            fontWeight: fontWeight.regular,
            color: getPathColor(colors, network),
          }}
        />
        <text
          className={"np-duration t1"}
          style={{
            fontWeight: isSlow(network) ? fontWeight.bold : fontWeight.regular,
            color: isSlow(network)
              ? getPathColor(colors, network)
              : colors.fg.neutralSubtle,
          }}
        >
          {formatDuration(network.duration)}
        </text>
        <text
          className={"np-time t1"}
          style={{
            fontWeight: fontWeight.regular,
            color: colors.fg.placeholder,
          }}
        >
          {formatTime(network.startTime)}
        </text>
      </view>

      {expanded && (
        <view className={"np-detailsContainer"}>
          <view ref={getNodeRef(matchNode.url)}>
            <HighlightText
              text={network.url}
              query={searchQuery}
              activeOccurrence={getActiveOccurrence(matchNode.url)}
              className={"np-url t3"}
              style={{
                fontWeight: fontWeight.regular,
                color: colors.fg.neutralSubtle,
              }}
            />
          </view>

          {/* Tabs */}
          <DetailTabs
            tabs={TABS}
            activeTab={activeTab}
            onSelectTab={onSelectTab}
          >
            <CopyButton label="cURL" getText={() => toCurl(network)} />
          </DetailTabs>

          {/* Tab Content */}
          <view className={"np-tabContent"}>
            {activeTab === "general" && (
              <NetworkGeneralSection network={network} />
            )}

            {activeTab === "request" && (
              <NetworkDetailSection
                section="request"
                headers={network.requestHeaders}
                body={network.requestBody}
                highlightQuery={searchQuery}
                getActiveOccurrence={getActiveOccurrence}
                getNodeRef={getNodeRef}
              />
            )}

            {activeTab === "response" && (
              <NetworkDetailSection
                section="response"
                headers={network.responseHeaders}
                body={network.responseBody}
                error={network.error}
                highlightQuery={searchQuery}
                getActiveOccurrence={getActiveOccurrence}
                getNodeRef={getNodeRef}
              />
            )}
          </view>
        </view>
      )}
    </view>
  );
};
