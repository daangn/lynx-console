import { useEffect, useRef, useState } from "@lynx-js/react";

// Keeps fog from lingering at the edge because of sub-pixel rounding
const EDGE_THRESHOLD = 1;

interface ScrollEdges {
  atStart: boolean;
  atEnd: boolean;
}

/**
 * Tracks whether a horizontal scroller sits at its start or end.
 * The scroll offset stays in a ref, so scrolling re-renders only when an edge is reached or left.
 */
export function useScrollEdges(overflow: number) {
  const scrollLeftRef = useRef(0);
  const overflowRef = useRef(overflow);
  overflowRef.current = overflow;
  const [edges, setEdges] = useState<ScrollEdges>({
    atStart: true,
    atEnd: overflow <= EDGE_THRESHOLD,
  });

  const update = (scrollLeft: number, currentOverflow: number) => {
    const atStart = scrollLeft <= EDGE_THRESHOLD;
    const atEnd = currentOverflow - scrollLeft <= EDGE_THRESHOLD;
    setEdges((prev) =>
      prev.atStart === atStart && prev.atEnd === atEnd
        ? prev
        : { atStart, atEnd },
    );
  };

  // The content or viewport width can change without a scroll event
  useEffect(() => {
    update(scrollLeftRef.current, overflow);
  }, [overflow]);

  const onScroll = (scrollLeft: number) => {
    scrollLeftRef.current = scrollLeft;
    update(scrollLeft, overflowRef.current);
  };

  return { ...edges, onScroll, scrollLeftRef };
}
