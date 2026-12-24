import { describe, expect, it } from "@rstest/core";
import type { PerformanceEntryData, PerformanceEntryType } from "../src/types";
import {
  formatTick,
  getDetails,
  getMetrics,
  getSubject,
  getSummary,
  getTicks,
  getTimeline,
} from "../src/utils/performanceDetails";

const T0 = 1_766_556_282_000;

const makeEntry = (
  entryType: PerformanceEntryType,
  name: string,
  raw: Record<string, unknown>,
): PerformanceEntryData => ({
  id: "1",
  entryType,
  name,
  timestamp: T0,
  rawEntry: { entryType, name, ...raw },
});

const metric = (name: string, from: string, start: number, end: number) => ({
  name,
  duration: end - start,
  startTimestampName: from,
  startTimestamp: T0 + start,
  endTimestampName: "paintEnd",
  endTimestamp: T0 + end,
});

// Measured on an iOS simulator
const loadBundle = makeEntry("pipeline", "loadBundle", {
  identifier: "",
  openTime: T0,
  createLynxStart: T0 + 0.5,
  createLynxEnd: T0 + 2.5,
  loadCoreStart: T0 + 2.4,
  loadCoreEnd: T0 + 20.8,
  pipelineStart: T0 + 50,
  pipelineEnd: T0 + 97.5,
  loadBundleStart: T0 + 50,
  loadBundleEnd: T0 + 97.3,
  mtsRenderStart: T0 + 50.1,
  mtsRenderEnd: T0 + 62,
  list_render_children_start: T0 + 62.2,
  list_render_children_end: T0 + 97,
  verifyTasmStart: 0,
  verifyTasmEnd: 0,
  paintEnd: T0 + 97.5,
  fcp: metric("fcp", "prepareTemplateStart", 0, 97.5),
  lynxFcp: metric("lynxFcp", "loadBundleStart", 50, 97.5),
  totalFcp: metric("totalFcp", "openTime", 0, 97.5),
  frameworkRenderingTiming: {
    diffVdomStart: T0 + 63,
    diffVdomEnd: T0 + 65,
    dsl: "react",
  },
  hostPlatformTiming: {
    hostPlatformType: "Android",
    layoutStart: T0 + 70,
    layoutEnd: T0 + 71,
  },
});

const labels = (entry: PerformanceEntryData) =>
  getTimeline(entry)?.rows.map((row) => row.label);

describe("getTimeline", () => {
  it("draws every timing in the entry, listed in the types or not", () => {
    expect(labels(loadBundle)).toEqual([
      "Page open",
      "Create LynxView",
      "Background runtime",
      "Not measured",
      "Pipeline",
      "Load bundle",
      "Main thread render",
      "List render children",
      "Diff",
      "Android layout",
      "Paint end",
    ]);
  });

  it("marks the time no stage covers", () => {
    const gap = getTimeline(loadBundle)?.rows.find((r) => r.source === "gap");
    expect(gap?.start).toBeCloseTo(T0 + 20.8);
    expect(gap?.end).toBeCloseTo(T0 + 50.1);
  });

  it("leaves the first load out of a reload", () => {
    const reload = makeEntry("pipeline", "reloadBundleFromBts", {
      openTime: T0,
      createLynxStart: T0 + 1,
      createLynxEnd: T0 + 3,
      loadCoreStart: T0 + 2,
      loadCoreEnd: T0 + 20,
      reloadBundleStart: T0 + 60_000,
      reloadBundleEnd: T0 + 60_040,
      paintEnd: T0 + 60_050,
    });
    expect(labels(reload)).toEqual(["Reload bundle", "Paint end"]);
    expect(getTimeline(reload)?.start).toBe(T0 + 60_000);
  });

  it("draws the range of each metric when the entry has no stages", () => {
    const fsp = makeEntry("metric", "fsp", {
      lynxFsp: metric("lynxFsp", "loadBundleStart", 50, 200),
      totalFsp: metric("totalFsp", "openTime", 0, 200),
      fspStatus: "success",
    });
    expect(labels(fsp)).toEqual(["Total FSP", "Lynx FSP"]);
    expect(getSummary(fsp)).toBe("FSP 200ms");
    expect(getDetails(fsp)).toEqual([["fspStatus", "success"]]);
  });

  it("returns null without timings", () => {
    expect(getTimeline(makeEntry("init", "container", {}))).toBeNull();
    expect(getSummary(makeEntry("init", "container", {}))).toBe("");
  });
});

describe("entry values", () => {
  it("lists metrics from the widest range and puts the first in the row", () => {
    expect(getMetrics(loadBundle).map((m) => m.key)).toEqual([
      "totalFcp",
      "fcp",
      "lynxFcp",
    ]);
    expect(getSummary(loadBundle)).toBe("FCP 97.5ms");
  });

  it("shows FMP for an update that has it", () => {
    const update = makeEntry("pipeline", "updateTriggeredByBts", {
      identifier: "__lynx_timing_actual_fmp",
      totalActualFmp: metric("totalActualFmp", "openTime", 0, 812),
    });
    expect(getSummary(update)).toBe("FMP 812ms");
    expect(getSubject(update)).toBe("__lynx_timing_actual_fmp");
    expect(getDetails(update)).toEqual([
      ["identifier", "__lynx_timing_actual_fmp"],
    ]);
  });

  it("shows the length of the timeline when there is no metric", () => {
    const update = { pipelineStart: T0 + 100, pipelineEnd: T0 + 119.5 };
    const nested = {
      ...update,
      frameworkRenderingTiming: { diffVdomStart: T0 + 90, dsl: "react" },
      hostPlatformTiming: { drawStart: T0 + 119, drawEnd: T0 + 124 },
    };
    const reload = {
      ...update,
      createLynxStart: T0,
      createLynxEnd: T0 + 2,
      loadCoreStart: T0 + 1,
      loadCoreEnd: T0 + 60,
      reloadBundleStart: T0 + 100,
      reloadBundleEnd: T0 + 130,
    };
    const summaries = [
      [update, "19.5ms"],
      [nested, "34ms"],
      [reload, "30ms"],
      [{ paintEnd: T0 }, ""],
    ] as const;
    for (const [raw, expected] of summaries) {
      const entry = makeEntry("pipeline", "updateTriggeredByBts", raw);
      const timeline = getTimeline(entry);
      expect(getSummary(entry)).toBe(expected);
      expect((timeline?.end ?? 0) - (timeline?.start ?? 0)).toBe(
        Number.parseFloat(expected || "0"),
      );
    }
  });

  it("describes a lazy bundle", () => {
    const raw = {
      componentUrl: "https://example.com/static/async/detail.lynx.bundle?v=1",
      size: 20_480,
      mode: "normal",
      loadSuccess: true,
      requireStart: T0,
      requireEnd: T0 + 30,
      decodeStart: T0 + 30,
      decodeEnd: T0 + 34,
    };
    const lazy = makeEntry("resource", "lazyBundle", raw);
    expect(getSummary(lazy)).toBe("34ms");
    expect(getSubject(lazy)).toBe(raw.componentUrl);
    expect(labels(lazy)).toEqual(["Download", "Decode"]);
    expect(getDetails(lazy)).toContainEqual(["size", "20.0 KB"]);

    const failed = makeEntry("resource", "lazyBundle", {
      ...raw,
      loadSuccess: false,
    });
    expect(getSummary(failed)).toBe("Failed");
  });

  it("reads nested framework and platform values", () => {
    expect(getDetails(loadBundle)).toEqual([
      ["dsl", "react"],
      ["hostPlatformType", "Android"],
    ]);
  });
});

describe("getTicks", () => {
  it.each([
    [93, ["0", "25ms", "50ms", "75ms"]],
    [19.5, ["0", "5ms", "10ms", "15ms"]],
    [100, ["0", "25ms", "50ms", "75ms", "100ms"]],
    [0.9, ["0", "0.25ms", "0.5ms", "0.75ms"]],
    [3105, ["0", "1s", "2s", "3s"]],
  ])("marks %s ms at round times", (total, expected) => {
    expect(getTicks(total).map(formatTick)).toEqual(expected);
  });

  it("marks three to five times whatever the length", () => {
    for (let total = 0.3; total < 100_000; total *= 1.07) {
      const { length } = getTicks(total);
      expect(length).toBeGreaterThanOrEqual(3);
      expect(length).toBeLessThanOrEqual(5);
    }
  });

  it("does not fail on an entry without a duration", () => {
    expect(getTicks(0)).toEqual([0]);
  });
});
