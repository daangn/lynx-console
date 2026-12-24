import { describe, expect, it } from "@rstest/core";
import {
  MAX_BODY_LENGTH,
  normalizeLimit,
  pushCapped,
  truncateBody,
} from "../src/shared/limits";
import { createBatcher } from "../src/utils/createBatcher";

describe("normalizeLimit", () => {
  it("keeps a valid limit and floors a fraction", () => {
    expect(normalizeLimit(300, 500)).toBe(300);
    expect(normalizeLimit(10.9, 500)).toBe(10);
  });

  it("falls back for a missing or unusable limit", () => {
    expect(normalizeLimit(undefined, 500)).toBe(500);
    expect(normalizeLimit(0, 500)).toBe(500);
    expect(normalizeLimit(-1, 500)).toBe(500);
    expect(normalizeLimit(Number.NaN, 500)).toBe(500);
    expect(normalizeLimit(Number.POSITIVE_INFINITY, 500)).toBe(500);
  });
});

describe("pushCapped", () => {
  it("returns nothing while the list is under the limit", () => {
    const list = [1, 2];
    expect(pushCapped(list, 3, 3)).toEqual([]);
    expect(list).toEqual([1, 2, 3]);
  });

  it("drops the oldest entries and returns them", () => {
    const list = [1, 2, 3];
    expect(pushCapped(list, 4, 3)).toEqual([1]);
    expect(list).toEqual([2, 3, 4]);
  });

  it("trims a list that is already over the limit", () => {
    const list = [1, 2, 3, 4, 5];
    expect(pushCapped(list, 6, 2)).toEqual([1, 2, 3, 4]);
    expect(list).toEqual([5, 6]);
  });
});

describe("truncateBody", () => {
  it("leaves a body at the limit untouched", () => {
    const body = "a".repeat(MAX_BODY_LENGTH);
    expect(truncateBody(body)).toBe(body);
  });

  it("cuts a longer body and says so", () => {
    const result = truncateBody("a".repeat(MAX_BODY_LENGTH + 1));
    expect(result.startsWith("a".repeat(MAX_BODY_LENGTH))).toBe(true);
    expect(result).toContain("[truncated");
    expect(result.length).toBeLessThan(MAX_BODY_LENGTH + 200);
  });
});

describe("createBatcher", () => {
  const wait = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms));

  it("runs once for a burst of calls", async () => {
    let runs = 0;
    const batcher = createBatcher(() => {
      runs++;
    }, 5);
    batcher.schedule();
    batcher.schedule();
    batcher.schedule();
    expect(runs).toBe(0);
    await wait(30);
    expect(runs).toBe(1);
  });

  it("runs again for a call made after it fired", async () => {
    let runs = 0;
    const batcher = createBatcher(() => {
      runs++;
    }, 5);
    batcher.schedule();
    await wait(30);
    batcher.schedule();
    await wait(30);
    expect(runs).toBe(2);
  });

  it("does not run after cancel", async () => {
    let runs = 0;
    const batcher = createBatcher(() => {
      runs++;
    }, 5);
    batcher.schedule();
    batcher.cancel();
    await wait(30);
    expect(runs).toBe(0);
  });
});
