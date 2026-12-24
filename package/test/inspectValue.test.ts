import { describe, expect, it } from "@rstest/core";
import { hasUnsafeNumber } from "../src/utils/formatBody";
import {
  getChildCount,
  getChildren,
  getOpenedLabel,
  getPreview,
  isExpandable,
} from "../src/utils/inspectValue";
import { matchesSearchQuery } from "../src/utils/logSearch";

const preview = (value: object) =>
  getPreview(value)
    .map((segment) => segment.text)
    .join("");

describe("getPreview", () => {
  it("summarizes containers in one line", () => {
    expect(preview({ user: "alice", id: 1, on: true, none: null })).toBe(
      "{user: 'alice', id: 1, on: true, none: null}",
    );
    expect(preview([1, { a: 1 }, [1, 2]])).toBe("Array(3) [1, {…}, Array(2)]");
    expect(preview(new Map([["a", 1]]))).toBe("Map(1) {'a' → 1}");
    expect(preview(new Set([1]))).toBe("Set(1) [1]");
    expect(preview(new TypeError("boom"))).toBe("TypeError: boom");
  });

  it("cuts long containers", () => {
    expect(preview([1, 2, 3, 4, 5, 6])).toBe("Array(6) [1, 2, 3, 4, 5, …]");
  });

  it("survives circular references and throwing getters", () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    Object.defineProperty(value, "bad", {
      enumerable: true,
      get() {
        throw new Error("no");
      },
    });
    expect(preview(value)).toContain("self: {…}");
    expect(preview(value)).toContain("bad: ");
  });
});

describe("getChildren", () => {
  it("reads one level and respects the limit", () => {
    expect(getChildren([1, 2, 3], 2).map((c) => c.value)).toEqual([1, 2]);
    expect(getChildren({ a: { b: 1 } })).toEqual([
      { id: ".a", label: "a", value: { b: 1 } },
    ]);
  });
});

it("treats dates and primitives as leaves", () => {
  expect(isExpandable(new Date())).toBe(false);
  expect(isExpandable("text")).toBe(false);
  expect(isExpandable(null)).toBe(false);
  expect(isExpandable({})).toBe(true);
});

it("finds logs by the text of an object preview", () => {
  const log = {
    id: "1",
    level: "log" as const,
    message: "",
    timestamp: 0,
    args: ["with object", { user: "alice" }],
  };
  expect(matchesSearchQuery(log, "alice")).toBe(true);
  expect(matchesSearchQuery(log, "bob")).toBe(false);
});

it("keeps the message of an opened error", () => {
  expect(getOpenedLabel(new TypeError("boom"), "muted")[0]?.text).toBe(
    "TypeError: boom",
  );
  expect(getOpenedLabel({ a: 1 }, "muted")[0]?.text).toBe("Object");
});

it("reads typed arrays by index", () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5, 6]);
  expect(preview(bytes)).toBe("Uint8Array(6) [1, 2, 3, 4, 5, …]");
  expect(getChildCount(bytes)).toBe(6);
  expect(getChildren(bytes, 1)).toEqual([{ id: "0", label: "0", value: 1 }]);
});

it("detects numbers that JSON.parse rounds", () => {
  expect(
    hasUnsafeNumber(JSON.parse('{"a":[{"id":12345678901234567890}]}')),
  ).toBe(true);
  expect(hasUnsafeNumber(JSON.parse('{"a":[1,"12345678901234567890"]}'))).toBe(
    false,
  );
});
