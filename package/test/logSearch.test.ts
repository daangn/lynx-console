import { describe, expect, it } from "@rstest/core";
import type { LogEntry, NetworkEntry } from "../src/types";
import {
  createSearchFilter,
  getFirstMatchPath,
  getSearchOpenKeys,
  matchesSearchQuery,
} from "../src/utils/logSearch";
import { matchesLogFilter } from "../src/utils/matchesLogFilter";

let seq = 0;
const entry = (args: unknown[], extra?: Partial<LogEntry>): LogEntry => ({
  id: `test-${seq++}`,
  level: "log",
  message: "",
  timestamp: 0,
  args,
  ...extra,
});

describe("matchesSearchQuery", () => {
  it("matches everything for an empty query", () => {
    expect(matchesSearchQuery(entry(["hello"]), "  ")).toBe(true);
  });

  it("matches printed text without regard to case", () => {
    expect(matchesSearchQuery(entry(["Hello World"]), "hello")).toBe(true);
    expect(matchesSearchQuery(entry(["Hello World"]), "bye")).toBe(false);
  });

  it("matches text after %s formatting and skips %c styles", () => {
    const log = entry(["%ctrack%c %s", "color:red", "", "screen_view"]);
    expect(matchesSearchQuery(log, "track screen_view")).toBe(true);
    expect(matchesSearchQuery(log, "color:red")).toBe(false);
  });

  it("matches keys and values inside a logged object", () => {
    const log = entry(["user", { id: 123, profile: { nickname: "gina" } }]);
    expect(matchesSearchQuery(log, "123")).toBe(true);
    expect(matchesSearchQuery(log, "nickname")).toBe(true);
    expect(matchesSearchQuery(log, "GINA")).toBe(true);
    expect(matchesSearchQuery(log, "id: 123")).toBe(true);
    expect(matchesSearchQuery(log, "missing")).toBe(false);
  });

  it("matches inside arrays, maps and %o arguments", () => {
    expect(matchesSearchQuery(entry([["alpha", "beta"]]), "beta")).toBe(true);
    expect(
      matchesSearchQuery(entry([new Map([["key", "mapped"]])]), "mapped"),
    ).toBe(true);
    expect(
      matchesSearchQuery(entry(["value: %o", { deep: "inside" }]), "inside"),
    ).toBe(true);
  });

  it("lists the rows to open down to a deep match", () => {
    const log = entry(["user", { id: 1, profile: { nickname: "gina" } }]);
    const key = `${log.id}-rest-1`;
    expect([...getSearchOpenKeys(log, "gina")]).toEqual([
      key,
      `${key}/.profile`,
    ]);
    expect([...getSearchOpenKeys(log, "id")]).toEqual([key]);
    expect(getSearchOpenKeys(log, "missing").size).toBe(0);
    expect(getSearchOpenKeys(log, "").size).toBe(0);
  });

  it("opens the pages in front of a match far down an array", () => {
    const items = Array.from({ length: 120 }, (_, index) => `item-${index}`);
    const log = entry([items]);
    const key = `${log.id}-rest-0`;
    expect([...getSearchOpenKeys(log, "item-119")]).toEqual([
      key,
      `${key}#50`,
      `${key}#100`,
    ]);
  });

  it("finds the first matching row for scrolling", () => {
    const log = entry([{ a: { b: "needle" }, c: "needle" }]);
    expect(getFirstMatchPath(log, "needle")).toBe(`${log.id}-rest-0/.a/.b`);
    expect(getFirstMatchPath(log, "missing")).toBeUndefined();
  });

  it("reads the object as it is at each search", () => {
    const state = { status: "loading" };
    const log = entry(["state", state]);
    expect(matchesSearchQuery(log, "loading")).toBe(true);
    state.status = "done";
    expect(matchesSearchQuery(log, "done")).toBe(true);
    expect(matchesSearchQuery(log, "loading")).toBe(false);
  });

  it("answers once per log within one search", () => {
    const state = { status: "loading" };
    const log = entry(["state", state]);
    const filter = createSearchFilter("loading");
    expect(filter(log)).toBe(true);
    state.status = "done";
    expect(filter(log)).toBe(true);
    expect(createSearchFilter("loading")(log)).toBe(false);
  });

  it("survives a circular object", () => {
    const circular: Record<string, unknown> = { name: "loop" };
    circular.self = circular;
    expect(matchesSearchQuery(entry([circular]), "loop")).toBe(true);
  });

  it("searches the fields of a network row", () => {
    const network: NetworkEntry = {
      id: "n1",
      url: "https://example.com/api/items",
      method: "POST",
      status: "success",
      statusCode: 201,
      startTime: 0,
      requestHeaders: { "x-trace": "abc" },
      requestBody: '{"title":"carrot"}',
      responseHeaders: { "content-type": "application/json" },
      responseBody: '{"ok":true}',
    };
    const log = entry(["POST /api/items", network], { source: "network" });
    expect(matchesSearchQuery(log, "/api/items")).toBe(true);
    expect(matchesSearchQuery(log, "x-trace")).toBe(true);
    expect(matchesSearchQuery(log, "carrot")).toBe(true);
    expect(matchesSearchQuery(log, "201")).toBe(true);
    expect(matchesSearchQuery(log, "startTime")).toBe(false);
  });
});

describe("matchesLogFilter", () => {
  it("matches a string filter against printed text only", () => {
    expect(matchesLogFilter(entry(["track screen_view"]), "track")).toBe(true);
    // A filter tab must not pick up a log because of a key inside an object
    expect(matchesLogFilter(entry(["event", { track: 1 }]), "track")).toBe(
      false,
    );
  });

  it("resets lastIndex of a global RegExp between entries", () => {
    const filter = /track/g;
    expect(matchesLogFilter(entry(["track a"]), filter)).toBe(true);
    expect(matchesLogFilter(entry(["track b"]), filter)).toBe(true);
  });

  it("treats a throwing function filter as no match", () => {
    expect(
      matchesLogFilter(entry(["x"]), () => {
        throw new Error("boom");
      }),
    ).toBe(false);
  });
});
