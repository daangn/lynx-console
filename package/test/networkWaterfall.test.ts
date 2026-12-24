import { describe, expect, it } from "@rstest/core";
import type { NetworkEntry } from "../src/types";
import { getShortPath } from "../src/utils/networkFormat";
import {
  getNetworkWaterfall,
  type WaterfallRow,
} from "../src/utils/networkWaterfall";

const ORIGIN = 1_700_000_000_000;

const request = (id: string, start: number, end?: number): NetworkEntry => ({
  id,
  url: `https://example.com/${id}`,
  method: "GET",
  status: end === undefined ? "pending" : "success",
  startTime: ORIGIN + start,
  ...(end !== undefined && { endTime: ORIGIN + end, duration: end - start }),
});

const waterfall = (...rows: NetworkEntry[]) =>
  getNetworkWaterfall(rows, ORIGIN);

const chained = (...rows: NetworkEntry[]) =>
  waterfall(...rows)
    .rows.filter((row) => row.chained)
    .map((row) => row.network.id);

const find = (rows: WaterfallRow[], id: string) =>
  rows.find((row) => row.network.id === id);

describe("getNetworkWaterfall", () => {
  it("places bars on a scale that ends with the last response", () => {
    const { total, rows } = waterfall(
      request("a", 0, 100),
      request("b", 100, 400),
    );
    expect(total).toBe(400);
    expect(find(rows, "a")).toMatchObject({ start: 0, end: 100, cut: false });
    expect(find(rows, "b")).toMatchObject({ start: 100, end: 400, cut: false });
  });

  it("cuts a response that comes after the window", () => {
    const { total, rows } = waterfall(
      request("a", 0, 100),
      request("b", 1500, 4200),
    );
    expect(total).toBe(3000);
    expect(find(rows, "b")).toMatchObject({
      start: 1500,
      end: 3000,
      cut: true,
    });
  });

  it("does not cut a response that lands on the end of the window", () => {
    expect(waterfall(request("a", 0, 3000)).rows[0]?.cut).toBe(false);
  });

  it("leaves out requests called after the window", () => {
    const { total, rows } = waterfall(
      request("a", 0, 100),
      request("late", 3001, 3100),
    );
    expect(total).toBe(100);
    expect(rows.map((row) => row.network.id)).toEqual(["a"]);
  });

  it("draws nothing once the first requests are gone from the buffer", () => {
    expect(waterfall(request("late", 60_000, 60_100)).rows).toEqual([]);
  });

  it("draws nothing without a start time or a finished request", () => {
    expect(getNetworkWaterfall([], undefined).rows).toEqual([]);
    expect(waterfall(request("a", 0)).rows).toEqual([]);
  });

  it("runs a pending request up to the end of the scale", () => {
    const { rows } = waterfall(request("a", 0, 200), request("b", 50));
    expect(find(rows, "b")).toMatchObject({ start: 50, end: 200, cut: false });
  });

  it("marks the back-to-back requests that led to the last response", () => {
    expect(
      chained(
        request("config", 0, 120),
        request("profile", 130, 340),
        request("ads", 350, 515),
        request("feed", 350, 760),
        request("recommend", 770, 1980),
      ),
    ).toEqual(["config", "profile", "feed", "recommend"]);
  });

  it("does not chain parallel requests or ones that start much later", () => {
    expect(chained(request("a", 0, 100), request("b", 5, 300))).toEqual([]);
    expect(chained(request("a", 0, 100), request("b", 900, 1000))).toEqual([]);
  });

  it("ends the walk when requests take no time", () => {
    expect(chained(request("a", 0, 100), request("b", 100, 100))).toEqual([
      "a",
      "b",
    ]);
  });
});

describe("getShortPath", () => {
  const short = (path: string) => getShortPath(`https://example.com${path}`);

  it("keeps a path that fits", () => {
    expect(short("/config")).toBe("/config");
    expect(short("/")).toBe("/");
  });

  it("keeps the end of a long path", () => {
    expect(short("/api/v2/users/1284/profile")).toBe("…/1284/profile");
    expect(short("/api/a-segment-that-is-very-long")).toBe(
      "…/a-segment-that-is-very-long",
    );
  });

  it("keeps the query, even with slashes in it", () => {
    expect(short("/graphql/?op=GetFilm")).toBe("/graphql?op=GetFilm");
    expect(short("/open?to=/a/b")).toBe("/open?to=/a/b");
  });
});
