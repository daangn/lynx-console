import {
  type ReactNode,
  type RefObject,
  useEffect,
  useState,
} from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { useFollowBottom } from "../hooks/useFollowBottom";
import { useNetworkSearch } from "../hooks/useNetworkSearch";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { NetworkEntry } from "../types";
import { TOOLBAR_SPACE } from "./FloatingToolbar";
import { JumpToBottom } from "./JumpToBottom";
import { NetworkListItem } from "./NetworkListItem";
import "./NetworkPanel.css";
import { NetworkSearchBar } from "./NetworkSearchBar";
import { NetworkWaterfall } from "./NetworkWaterfall";

// Kept while the app runs, so reopening the console shows the same view
let savedChartOn = false;

interface NetworkListProps {
  networks: NetworkEntry[];
  listRef: RefObject<NodesRef>;
  searchQuery: string;
  selectedId: string | null;
  renderItem: (network: NetworkEntry) => ReactNode;
}

const NetworkList = ({
  networks,
  listRef,
  searchQuery,
  selectedId,
  renderItem,
}: NetworkListProps) => {
  // An open request or a search result must stay in place when new requests arrive
  const follow = useFollowBottom({
    listRef,
    items: networks,
    paused:
      networks.some((network) => network.id === selectedId) ||
      searchQuery.trim().length > 0,
  });
  // Starts at the open request, such as one opened in the chart. The row before it
  // goes first, so the toolbar does not cover it
  const [startIndex] = useState(
    () => networks.findIndex((network) => network.id === selectedId) - 1,
  );

  return (
    <view
      className={"cp-logListWrapper"}
      bindlayoutchange={(e) => follow.onListHeightChange(e.detail.height)}
    >
      <list
        ref={listRef}
        scroll-orientation="vertical"
        className={"cp-logList"}
        {...follow.listProps}
        {...(startIndex > 0 && { "initial-scroll-index": startIndex })}
      >
        {networks.map((network, index) => (
          <list-item key={network.id} item-key={network.id}>
            <view
              {...(index === networks.length - 1 && {
                ref: follow.lastItemRef,
              })}
              style={{
                paddingTop: index === 0 ? `${TOOLBAR_SPACE}px` : "0px",
              }}
            >
              {renderItem(network)}
            </view>
          </list-item>
        ))}
      </list>
      {follow.showJump && (
        <JumpToBottom newCount={follow.newCount} onTap={follow.jumpToBottom} />
      )}
    </view>
  );
};

interface NetworkPanelProps {
  networks: NetworkEntry[];
  clearNetworks: () => void;
  // 통합 리스트와 같은 검색어를 써요. 탭을 오가도 검색어가 유지돼요
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}

export const NetworkPanel = ({
  networks,
  clearNetworks,
  searchQuery,
  setSearchQuery,
}: NetworkPanelProps) => {
  const colors = useThemeColors();
  // 수동으로 펼친 단일 항목(아코디언). 검색 매치는 별도로 자동 펼침된다.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 매치로 자동 펼쳐졌지만 사용자가 직접 접은 항목들(자동 펼침을 무시)
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [chartOn, setChartOn] = useState(savedChartOn);
  useEffect(() => {
    savedChartOn = chartOn;
  }, [chartOn]);
  const search = useNetworkSearch(networks, searchQuery);
  const searching = searchQuery.trim().length > 0;
  const showChart = chartOn && !searching;

  const isExpanded = (id: string): boolean => {
    if (collapsedIds.has(id)) return false;
    return selectedId === id || search.isMatched(id);
  };

  const toggleExpanded = (id: string): void => {
    if (isExpanded(id)) {
      // 접기: 아코디언 선택을 해제하고, 매치 항목이면 자동 펼침도 끈다
      setSelectedId((cur) => (cur === id ? null : cur));
      if (search.isMatched(id)) {
        setCollapsedIds((prev) => new Set(prev).add(id));
      }
    } else {
      // 펼치기: 아코디언 선택 + 접힘 표시 해제
      setSelectedId(id);
      setCollapsedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const renderItem = (network: NetworkEntry) => (
    <NetworkListItem
      network={network}
      expanded={isExpanded(network.id)}
      onToggle={() => toggleExpanded(network.id)}
      activeTab={search.getActiveTab(network.id)}
      searchQuery={searchQuery}
      onSelectTab={(tab) => search.selectTab(network.id, tab)}
      getActiveOccurrence={(nodeKey) =>
        search.getActiveOccurrence(network.id, nodeKey)
      }
      getNodeRef={(nodeKey) => search.getNodeRef(network.id, nodeKey)}
    />
  );

  return (
    <view className={"np-container"}>
      {networks.length === 0 ? (
        <view className={"np-placeholder"}>
          <text
            className={"np-placeholderText t4"}
            style={{
              fontWeight: fontWeight.regular,
              color: colors.fg.disabled,
            }}
          >
            No network requests yet
          </text>
        </view>
      ) : showChart ? (
        <NetworkWaterfall
          networks={networks}
          selectedId={selectedId}
          onSelect={toggleExpanded}
          renderItem={renderItem}
        />
      ) : (
        <NetworkList
          networks={networks}
          listRef={search.listRef}
          searchQuery={searchQuery}
          selectedId={selectedId}
          renderItem={renderItem}
        />
      )}
      <NetworkSearchBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchInputRef={search.searchInputRef}
        totalMatches={search.totalMatches}
        activeIndex={search.activeIndex}
        goToMatch={search.goToMatch}
        clearNetworks={clearNetworks}
        showChart={showChart}
        toggleChart={() => {
          if (!searching) setChartOn((on) => !on);
        }}
      />
    </view>
  );
};
