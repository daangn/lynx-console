import { type RefObject, useEffect, useRef, useState } from "@lynx-js/react";
import type {
  ListScrollEvent,
  ListScrollStateChangeEvent,
  NodesRef,
} from "@lynx-js/types";
import { invokeAsync } from "../utils/invokeAsync";

// Within this many pixels of the end counts as "at the bottom"
const BOTTOM_THRESHOLD = 24;
// Time for a row that just opened, closed or appeared to finish its layout
const LAYOUT_DELAY = 80;

interface Item {
  id: string;
}

interface FollowBottomOptions<T extends Item> {
  listRef: RefObject<NodesRef>;
  // Items shown in the list
  items: T[];
  // Items before filtering. One that reappears when a filter is lifted does not count as new
  allItems?: T[];
  // While true the list never moves by itself, for example while a row is open or a search is on
  paused?: boolean;
}

/** Whether old items were dropped from the front. New ones may have been added at the end at the same time */
export function isTrimmedFromFront(
  prev: { id: string }[],
  items: { id: string }[],
): boolean {
  const first = items[0];
  if (!first) return false;
  const start = prev.findIndex((item) => item.id === first.id);
  return (
    start > 0 &&
    prev.slice(start).every((item, index) => items[index]?.id === item.id)
  );
}

/**
 * Keeps a list at the bottom as items arrive, until the user scrolls up to read.
 * Also tells when to show the jump-to-bottom button and how many items arrived meanwhile.
 */
export function useFollowBottom<T extends Item>({
  listRef,
  items,
  allItems = items,
  paused = false,
}: FollowBottomOptions<T>) {
  const [pinned, setPinned] = useState(!paused);
  // Show the jump-to-bottom button only when actually away from the bottom
  const [away, setAway] = useState(false);
  // Updated together with the state, so items that arrive right after an event respect it too
  const pinnedRef = useRef(!paused);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const seenIdsRef = useRef(new Set<string>());
  const draggingRef = useRef(false);
  const atBottomRef = useRef(true);
  // Only what the scroll position itself said. A measured row can report a stale position on iOS
  const scrolledToBottomRef = useRef(!paused);
  const listHeightRef = useRef(0);
  const lastItemRef = useRef<NodesRef>(null);

  const lastId = items[items.length - 1]?.id;

  const markAllSeen = () => {
    seenIdsRef.current = new Set(allItems.map((item) => item.id));
  };

  // The first items of an empty list are in view right away, even when it starts out paused
  const wasEmptyRef = useRef(true);
  if (wasEmptyRef.current && allItems.length > 0) markAllSeen();
  wasEmptyRef.current = allItems.length === 0;

  const updatePinned = (next: boolean) => {
    if (next && pausedRef.current) {
      // Reaching the bottom still counts as having seen everything
      markAllSeen();
      return;
    }
    if (!next && pinnedRef.current) markAllSeen();
    pinnedRef.current = next;
    setPinned(next);
  };

  const scrollToBottom = () => {
    if (items.length === 0) return;
    listRef.current
      ?.invoke({
        method: "scrollToPosition",
        // No animation, so a stream of items does not compete with the user's own scrolling
        params: {
          position: items.length - 1,
          index: items.length - 1,
          alignTo: "bottom",
          smooth: false,
        },
        fail: () => {},
      })
      .exec();
  };

  const onScroll = (e: ListScrollEvent) => {
    const { deltaY, scrollTop, scrollHeight } = e.detail;
    // Lynx web does not report listHeight, so fall back to the measured height
    const listHeight =
      e.detail.listHeight > 0 ? e.detail.listHeight : listHeightRef.current;
    const hasDimensions = listHeight > 0;
    atBottomRef.current = hasDimensions
      ? scrollHeight - listHeight - scrollTop <= BOTTOM_THRESHOLD
      : false;
    scrolledToBottomRef.current = atBottomRef.current;

    // Content shorter than the viewport has nowhere to scroll. Stop here so the scroll
    // events fired during the first layout do not turn following off
    if (hasDimensions && scrollHeight - listHeight <= BOTTOM_THRESHOLD) {
      setAway(false);
      if (!draggingRef.current) updatePinned(true);
      return;
    }
    if (hasDimensions) setAway(!atBottomRef.current);
    else if (deltaY < 0) setAway(true);

    // Moving up releases at once, even near the bottom
    if (deltaY < 0) {
      updatePinned(false);
      return;
    }
    if (draggingRef.current) return;
    // The bottom moving away because items were added does not turn following off
    if (deltaY > 0 && atBottomRef.current) updatePinned(true);
  };

  const cancelMeasureRef = useRef<() => void>(() => {});

  /** Checks where the last row really is, once the layout has settled */
  const measureAway = () => {
    cancelMeasureRef.current();
    let cancelled = false;
    const timer = setTimeout(async () => {
      let isAway = true;
      try {
        const [last, list] = await Promise.all([
          invokeAsync<{ bottom: number }>(
            lastItemRef.current,
            "boundingClientRect",
          ),
          invokeAsync<{ bottom: number }>(
            listRef.current,
            "boundingClientRect",
          ),
        ]);
        isAway = last.bottom - list.bottom > BOTTOM_THRESHOLD;
      } catch {
        // The last row is not rendered, so it is far below
      }
      if (cancelled || draggingRef.current) return;
      atBottomRef.current = !isAway;
      setAway(isAway);
      if (!isAway && scrolledToBottomRef.current) updatePinned(true);
    }, LAYOUT_DELAY);
    const cancel = () => {
      cancelled = true;
      clearTimeout(timer);
    };
    cancelMeasureRef.current = cancel;
    return cancel;
  };
  useEffect(() => () => cancelMeasureRef.current(), []);

  const onScrollStateChange = (e: ListScrollStateChangeEvent) => {
    // ListScrollState: 2 = dragging, 1 = idle. The types package must not be imported at runtime
    if (e.detail.state === 2) {
      draggingRef.current = true;
      updatePinned(false);
    } else if (e.detail.state === 1) {
      draggingRef.current = false;
      if (atBottomRef.current) updatePinned(true);
      // On iOS scrollHeight is off after a tall row opens, so the events can miss the bottom
      else measureAway();
    }
  };

  const onScrollToLower = () => {
    atBottomRef.current = true;
    scrolledToBottomRef.current = true;
    setAway(false);
    if (!draggingRef.current) updatePinned(true);
  };

  const onListHeightChange = (height: number) => {
    const changed = listHeightRef.current !== height;
    listHeightRef.current = height;
    // The keyboard changes the list height and pulls it off the bottom. Re-pin if we were following
    if (changed && pinnedRef.current && !draggingRef.current) scrollToBottom();
  };

  // When search or a filter shrinks the list no scroll event fires, so the button could linger.
  // Follow the new list from the bottom again.
  // If old items were only trimmed from the front, keep the reading position
  const prevItemsRef = useRef(items);
  useEffect(() => {
    const prev = prevItemsRef.current;
    prevItemsRef.current = items;
    if (items.length >= prev.length) return;
    if (isTrimmedFromFront(prev, items)) return;
    draggingRef.current = false;
    atBottomRef.current = true;
    scrolledToBottomRef.current = true;
    setAway(false);
    updatePinned(true);
  }, [items]);

  useEffect(() => {
    if (paused) updatePinned(false);
  }, [paused]);

  // pinnedRef also stops this when a drag starts right after the render
  useEffect(() => {
    if (!pinnedRef.current || draggingRef.current) return;
    scrollToBottom();
  }, [items.length, lastId, pinned]);

  // Opening a row or adding one below it changes the height without a scroll event,
  // so measure where the last row ended up
  useEffect(() => {
    if (pinnedRef.current || lastId === undefined) return;
    return measureAway();
  }, [paused, items.length, lastId]);

  return {
    // Attach to the last row
    lastItemRef,
    showJump: !pinned && away && items.length > 0,
    newCount: pinned
      ? 0
      : items.filter((item) => !seenIdsRef.current.has(item.id)).length,
    jumpToBottom: () => {
      draggingRef.current = false;
      markAllSeen();
      setAway(false);
      updatePinned(true);
      scrollToBottom();
    },
    onListHeightChange,
    listProps: {
      "initial-scroll-index": pinnedRef.current
        ? Math.max(0, items.length - 1)
        : 0,
      "lower-threshold-item-count": 1,
      bindscroll: onScroll,
      bindscrollstatechange: onScrollStateChange,
      bindscrolltolower: onScrollToLower,
    },
  };
}
