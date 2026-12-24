import { renderHook } from "@lynx-js/react/testing-library";
import { describe, expect, it } from "@rstest/core";
import {
  isTrimmedFromFront,
  useFollowBottom,
} from "../src/hooks/useFollowBottom";

const items = (...ids: string[]) => ids.map((id) => ({ id }));

const scroll = (deltaY: number, scrollTop: number) =>
  ({
    detail: { deltaY, scrollTop, scrollHeight: 1000, listHeight: 100 },
  }) as never;

const render = (list: { id: string }[], paused: boolean) =>
  renderHook(
    (props: { list: { id: string }[]; paused: boolean }) =>
      useFollowBottom({
        listRef: { current: null },
        items: props.list,
        paused: props.paused,
      }),
    { initialProps: { list, paused } },
  );

describe("isTrimmedFromFront", () => {
  it("tells a trim from a filter, even when items were added at the same time", () => {
    const prev = items("a", "b", "c", "d");
    expect(isTrimmedFromFront(prev, items("c", "d"))).toBe(true);
    expect(isTrimmedFromFront(prev, items("d", "e"))).toBe(true);
    expect(isTrimmedFromFront(prev, items("a", "c"))).toBe(false);
    expect(isTrimmedFromFront(prev, items("b", "d"))).toBe(false);
    expect(isTrimmedFromFront(prev, [])).toBe(false);
  });
});

describe("useFollowBottom", () => {
  it("does not count items that were already there when it starts paused", () => {
    const { result, rerender } = render([], true);
    rerender({ list: items("a", "b"), paused: true });
    expect(result.current.newCount).toBe(0);
    rerender({ list: items("a", "b", "c"), paused: true });
    expect(result.current.newCount).toBe(1);
  });

  it("clears the count when the user scrolls to the bottom while paused", () => {
    const { result, rerender } = render(items("a"), true);
    rerender({ list: items("a", "b"), paused: true });
    expect(result.current.newCount).toBe(1);
    result.current.listProps.bindscroll(scroll(10, 900));
    rerender({ list: items("a", "b"), paused: true });
    expect(result.current.newCount).toBe(0);
  });
});
