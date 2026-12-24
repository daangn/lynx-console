import {
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "@lynx-js/react";
import type { NodesRef } from "@lynx-js/types";
import { countOccurrences } from "../components/HighlightText";
import type { NetworkEntry } from "../types";
import { formatNetworkResponseBody } from "../utils/formatBody";
import { useScrollToActiveMatch } from "./useScrollToActiveMatch";

export type NetworkTab = "general" | "request" | "response";
export const DEFAULT_TAB: NetworkTab = "response";
type Section = "request" | "response";

// 렌더되는 개별 <text> 노드를 고유 식별하는 키 생성기.
// 훅(매치 카운트)과 렌더(강조)가 반드시 같은 키를 쓰도록 한곳에서 관리한다.
export const matchNode = {
  url: "url",
  body: (section: Section): string => `${section}:body`,
  headerKey: (section: Section, name: string): string =>
    `${section}:hdr:${name}:k`,
  headerValue: (section: Section, name: string): string =>
    `${section}:hdr:${name}:v`,
};

// 검색어의 개별 등장(매치) 하나
interface SearchMatch {
  entryId: string;
  entryIndex: number;
  tab: NetworkTab;
  // 렌더되는 <text> 노드 식별자(matchNode로 생성)
  nodeKey: string;
  // 그 노드 텍스트 안에서의 0-based 등장 순번
  localIndex: number;
}

/**
 * 네트워크 패널의 검색 상태와 매치 네비게이션을 담당한다.
 * url / request·response 헤더 / request·response body 안의 모든 등장을
 * 노드 단위로 모아 위/아래 이동, 스크롤 포커스, 탭 전환, 활성 매치 강조를 제공한다.
 */
export function useNetworkSearch(
  networks: NetworkEntry[],
  searchQuery: string,
) {
  // 전체 매치 배열 기준 현재 인덱스(음수/초과는 wrap 처리)
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  // 항목별 탭 선택 상태(매치로 이동하거나 직접 탭을 누르면 갱신)
  const [tabOverrides, setTabOverrides] = useState<Record<string, NetworkTab>>(
    {},
  );
  const searchInputRef = useRef<NodesRef>(null);
  const listRef = useRef<NodesRef>(null);
  // 현재 활성 매치가 렌더된 노드(헤더 행 / body 섹션 / url 행)에 붙는 ref
  const activeNodeRef = useRef<NodesRef>(null);

  // 검색어가 바뀌면 첫 매치부터 다시 시작하고 탭 선택도 매치를 따르도록 초기화
  useEffect(() => {
    setCurrentMatchIndex(0);
    setTabOverrides({});
  }, [searchQuery]);

  useEffect(() => {
    if (searchQuery) {
      searchInputRef.current
        ?.invoke({ method: "setValue", params: { value: searchQuery } })
        .exec();
    }
  }, []);

  const matches = useMemo<SearchMatch[]>(() => {
    if (!searchQuery.trim()) return [];
    const result: SearchMatch[] = [];
    networks.forEach((network, entryIndex) => {
      // 렌더 순서와 동일하게 노드를 훑으며 각 노드의 등장마다 매치를 만든다
      const addNode = (tab: NetworkTab, nodeKey: string, text?: string) => {
        const count = countOccurrences(text, searchQuery);
        for (let localIndex = 0; localIndex < count; localIndex++) {
          result.push({
            entryId: network.id,
            entryIndex,
            tab,
            nodeKey,
            localIndex,
          });
        }
      };
      const addHeaders = (
        section: Section,
        headers?: Record<string, string>,
      ) => {
        for (const [key, value] of Object.entries(headers ?? {})) {
          addNode(section, matchNode.headerKey(section, key), key);
          addNode(section, matchNode.headerValue(section, key), value);
        }
      };

      // The URL sits above the tabs and shows in any of them
      addNode(DEFAULT_TAB, matchNode.url, network.url);
      addNode(
        "response",
        matchNode.body("response"),
        formatNetworkResponseBody(network),
      );
      addHeaders("response", network.responseHeaders);
      addNode("request", matchNode.body("request"), network.requestBody);
      addHeaders("request", network.requestHeaders);
    });
    return result;
  }, [networks, searchQuery]);

  const activeIndex =
    matches.length > 0
      ? ((currentMatchIndex % matches.length) + matches.length) % matches.length
      : 0;
  const activeMatch = matches[activeIndex];

  // 일치한 항목 id 집합과 항목별 기본 탭(첫 매치 기준)
  const { matchedIds, defaultTabByEntry } = useMemo(() => {
    const ids = new Set<string>();
    const tabByEntry = new Map<string, NetworkTab>();
    for (const match of matches) {
      ids.add(match.entryId);
      if (!tabByEntry.has(match.entryId)) {
        tabByEntry.set(match.entryId, match.tab);
      }
    }
    return { matchedIds: ids, defaultTabByEntry: tabByEntry };
  }, [matches]);

  // 활성 매치가 바뀌면 그 노드를 리스트 상단으로 스크롤한다(상세 전략은 훅 참고)
  useScrollToActiveMatch(
    listRef,
    activeNodeRef,
    activeMatch
      ? {
          entryId: activeMatch.entryId,
          entryIndex: activeMatch.entryIndex,
          tab: activeMatch.tab,
          nodeKey: activeMatch.nodeKey,
          index: activeIndex,
          query: searchQuery,
        }
      : null,
  );

  return {
    searchInputRef,
    listRef,
    totalMatches: matches.length,
    matchedCount: matchedIds.size,
    activeIndex,
    isMatched: (id: string): boolean => matchedIds.has(id),
    // 활성 항목은 매치 위치의 탭을 따른다(수동 탭 선택이 있으면 그것을 우선)
    getActiveTab: (id: string): NetworkTab =>
      tabOverrides[id] ??
      (activeMatch?.entryId === id ? activeMatch.tab : undefined) ??
      defaultTabByEntry.get(id) ??
      DEFAULT_TAB,
    selectTab: (id: string, tab: NetworkTab): void =>
      setTabOverrides((prev) => ({ ...prev, [id]: tab })),
    // 이 항목/노드에서 현재 활성 매치의 등장 순번(아니면 -1)
    getActiveOccurrence: (id: string, nodeKey: string): number =>
      activeMatch &&
      activeMatch.entryId === id &&
      activeMatch.nodeKey === nodeKey
        ? activeMatch.localIndex
        : -1,
    // 활성 매치 노드에만 스크롤용 ref를 부여한다(나머지는 undefined)
    getNodeRef: (
      id: string,
      nodeKey: string,
    ): RefObject<NodesRef> | undefined =>
      activeMatch &&
      activeMatch.entryId === id &&
      activeMatch.nodeKey === nodeKey
        ? activeNodeRef
        : undefined,
    goToMatch: (delta: number): void => {
      if (matches.length === 0) return;
      // 이동 시 탭 선택을 비워 활성 항목이 매치 위치의 탭을 따르도록 한다
      setTabOverrides({});
      setCurrentMatchIndex((prev) => prev + delta);
    },
  };
}
