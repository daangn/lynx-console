import type { RefObject } from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { matchNode, type NetworkTab } from "../hooks/useNetworkSearch";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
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
        className={"np-itemRow s-row"}
        style={{ backgroundColor: getItemBg(colors, network) }}
        bindtap={onToggle}
      >
        <text
          className={"np-statusCode t3"}
          style={textStyle(getStatusCodeColor(colors, network))}
        >
          {getStatusText(network)}
        </text>
        <text
          className={"np-method t3"}
          style={textStyle(
            getMethodColor(colors, network.method),
            fontWeight.bold,
          )}
        >
          {network.method}
        </text>
        <HighlightText
          text={extractPath(network.url)}
          query={searchQuery}
          className={"np-path s-ellipsis t3"}
          singleLine
          style={textStyle(getPathColor(colors, network))}
        />
        <text
          className={"s-fixed t1"}
          style={textStyle(
            isSlow(network)
              ? getPathColor(colors, network)
              : colors.fg.neutralSubtle,
            isSlow(network) ? fontWeight.bold : fontWeight.regular,
          )}
        >
          {formatDuration(network.duration)}
        </text>
        <text className={"s-fixed t1"} style={textStyle(colors.fg.placeholder)}>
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
              style={textStyle(colors.fg.neutralSubtle)}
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
          <view className={"np-tabContent s-col"}>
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
