import { afterEach, beforeEach, describe, expect, it } from "@rstest/core";
import { initLogMonitor } from "../src/setup/setupLogMonitor";
import {
  formatRequestBody,
  initNetworkMonitor,
} from "../src/setup/setupNetworkMonitor";
import { MAX_BODY_LENGTH, MAX_TOTAL_BODY_LENGTH } from "../src/shared/limits";

type AnyRecord = Record<string, unknown>;
type FetchStub = (input: RequestInfo | URL, init?: RequestInit) => unknown;

const globals = globalThis as unknown as AnyRecord & {
  lynx: AnyRecord;
  fetch: unknown;
};

const state = () => {
  const current = globalThis.__LYNX_CONSOLE__?.state;
  if (!current) throw new Error("monitor state is missing");
  return current;
};

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const waitFor = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !check(); i++) await tick();
  if (!check()) throw new Error("condition was not met in time");
};

describe("initLogMonitor", () => {
  const METHODS = ["log", "warn", "error", "info", "debug"] as const;
  let saved: AnyRecord;

  beforeEach(() => {
    saved = {};
    for (const method of METHODS) saved[method] = console[method];
    // Keep the test output clean: the monitor forwards to these
    for (const method of METHODS) {
      (console as unknown as AnyRecord)[method] = () => {};
    }
    globalThis.__LYNX_CONSOLE__ = undefined;
  });

  afterEach(() => {
    for (const method of METHODS) {
      (console as unknown as AnyRecord)[method] = saved[method];
    }
    globalThis.__LYNX_CONSOLE__ = undefined;
  });

  it("captures every level, console.debug included", () => {
    initLogMonitor();
    console.log("a");
    console.info("b");
    console.warn("c");
    console.error("d");
    console.debug("e", { n: 1 });

    const logs = state().logs ?? [];
    expect(logs.map((entry) => entry.level)).toEqual([
      "log",
      "info",
      "warn",
      "error",
      "debug",
    ]);
    expect(logs[4]?.args).toEqual(["e", { n: 1 }]);
  });

  it("forwards to the original console method", () => {
    const calls: unknown[][] = [];
    (console as unknown as AnyRecord).debug = (...args: unknown[]) => {
      calls.push(args);
    };
    initLogMonitor();
    console.debug("forwarded");
    expect(calls).toEqual([["forwarded"]]);
  });

  it("still records console.debug when the runtime has none", () => {
    (console as unknown as AnyRecord).debug = undefined;
    initLogMonitor();
    console.debug("fallback");
    expect(state().logs?.map((entry) => entry.level)).toEqual(["debug"]);
  });

  it("keeps only the latest maxLogs entries", () => {
    initLogMonitor({ maxLogs: 3 });
    for (let i = 0; i < 5; i++) console.log(i);
    expect(state().logs?.map((entry) => entry.args[0])).toEqual([2, 3, 4]);
  });

  it("notifies subscribers until they unsubscribe", () => {
    initLogMonitor();
    const seen: unknown[] = [];
    const unsubscribe = state().logSubscribe?.((entry) => {
      seen.push(entry.args[0]);
    });
    console.log("first");
    unsubscribe?.();
    console.log("second");
    expect(seen).toEqual(["first"]);
  });
});

describe("formatRequestBody", () => {
  it("passes text through", () => {
    expect(formatRequestBody(undefined)).toBe(undefined);
    expect(formatRequestBody(null)).toBe(undefined);
    expect(formatRequestBody("")).toBe("");
    expect(formatRequestBody('{"a":1}')).toBe('{"a":1}');
    expect(formatRequestBody(new URLSearchParams({ q: "당근" }))).toBe(
      "q=%EB%8B%B9%EA%B7%BC",
    );
  });

  it("describes binary bodies by size", () => {
    expect(formatRequestBody(new ArrayBuffer(8))).toBe(
      "[binary body: 8 bytes]",
    );
    expect(formatRequestBody(new Uint8Array(3))).toBe("[binary body: 3 bytes]");
  });

  it("shows the contents of a plain object next to what is sent", () => {
    expect(formatRequestBody({ a: 1 })).toBe('[object Object] {"a":1}');
  });
});

describe("initNetworkMonitor", () => {
  let savedFetch: unknown;
  let savedLynxFetch: unknown;
  let savedLog: unknown;
  let savedError: unknown;
  let stub: FetchStub;

  const monitoredFetch = (input: RequestInfo | URL, init?: RequestInit) =>
    (globals.lynx.fetch as typeof fetch)(input, init);

  const json = (body: string) =>
    new Response(body, { headers: { "content-type": "application/json" } });

  // Starts the monitor over an unwrapped fetch, so a second call in one test
  // does not wrap the first monitor
  const install = (options?: { maxNetworks?: number }) => {
    const forward: FetchStub = (input, init) => stub(input, init);
    globals.fetch = forward;
    globals.lynx.fetch = forward;
    globalThis.__LYNX_CONSOLE__ = undefined;
    initNetworkMonitor(options);
  };

  beforeEach(() => {
    savedFetch = globals.fetch;
    savedLynxFetch = globals.lynx.fetch;
    savedLog = console.log;
    savedError = console.error;
    console.log = () => {};
    console.error = () => {};
    stub = () => Promise.resolve(json("{}"));
    install();
  });

  afterEach(() => {
    globals.fetch = savedFetch;
    globals.lynx.fetch = savedLynxFetch;
    console.log = savedLog as typeof console.log;
    console.error = savedError as typeof console.error;
    globalThis.__LYNX_CONSOLE__ = undefined;
  });

  it("records a request and fills in the response", async () => {
    stub = () => Promise.resolve(json('{"ok":true}'));
    const response = await monitoredFetch("https://example.com/items", {
      method: "POST",
      headers: { "x-trace": "abc" },
      body: '{"title":"carrot"}',
    });
    expect(await response.text()).toBe('{"ok":true}');

    await waitFor(() => state().networks?.[0]?.responseBody === '{"ok":true}');
    const entry = state().networks?.[0];
    expect(entry?.url).toBe("https://example.com/items");
    expect(entry?.method).toBe("POST");
    expect(entry?.status).toBe("success");
    expect(entry?.statusCode).toBe(200);
    expect(entry?.requestHeaders).toEqual({ "x-trace": "abc" });
    expect(entry?.requestBody).toBe('{"title":"carrot"}');
    expect(entry?.responseHeaders?.["content-type"]).toBe("application/json");
    expect(state().networksMap?.get(entry?.id ?? "")).toBe(entry);
  });

  it("hands the response to the page before the body has arrived", async () => {
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    stub = () =>
      Promise.resolve(
        new Response(body, {
          headers: { "content-type": "application/json" },
        }),
      );

    const response = await monitoredFetch("https://example.com/slow");
    const entry = () => state().networks?.[0];
    expect(entry()?.status).toBe("success");
    expect(entry()?.statusCode).toBe(200);
    expect(entry()?.responseBody).toBe("");

    controller?.enqueue(new TextEncoder().encode('{"late":true}'));
    controller?.close();

    expect(await response.text()).toBe('{"late":true}');
    await waitFor(() => entry()?.responseBody === '{"late":true}');
  });

  it("does not read a binary response", async () => {
    stub = () =>
      Promise.resolve(
        new Response(new Uint8Array([1, 2, 3]), {
          headers: { "content-type": "image/png" },
        }),
      );
    const response = await monitoredFetch("https://example.com/a.png");
    await tick();
    expect(state().networks?.[0]?.responseBody).toBe("");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("records the body of a Request passed as the input", async () => {
    let received: string | undefined;
    stub = async (input) => {
      received = await (input as Request).text();
      return json("{}");
    };
    const request = new Request("https://example.com/items", {
      method: "PUT",
      headers: { "x-from": "request" },
      body: '{"from":"request"}',
    });
    await monitoredFetch(request);

    expect(received).toBe('{"from":"request"}');
    await waitFor(
      () => state().networks?.[0]?.requestBody === '{"from":"request"}',
    );
    const entry = state().networks?.[0];
    expect(entry?.method).toBe("PUT");
    expect(entry?.requestHeaders?.["x-from"]).toBe("request");
  });

  it("does not record a binary Request body as text", async () => {
    const request = new Request("https://example.com/upload", {
      method: "POST",
      body: new Uint8Array([0, 255, 254, 1]),
    });
    await monitoredFetch(request);
    await waitFor(() => state().networks?.[0]?.requestBody !== "");
    expect(state().networks?.[0]?.requestBody).toBe("[binary body]");
  });

  it("stays quiet when the page aborts while the body is being read", async () => {
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    stub = () =>
      Promise.resolve(
        new Response(body, {
          headers: { "content-type": "application/json" },
        }),
      );
    const errors: unknown[] = [];
    console.error = (...args: unknown[]) => errors.push(args);

    const abort = new AbortController();
    await monitoredFetch("https://example.com/aborted", {
      signal: abort.signal,
    });
    abort.abort();
    controller?.error(new Error("aborted"));

    const entry = () => state().networks?.[0];
    await tick();
    expect(entry()?.responseBody).toBe("");
    expect(errors).toEqual([]);
  });

  it("marks a failed request and rethrows", async () => {
    stub = () => Promise.reject(new TypeError("Network request failed"));
    let caught: unknown;
    try {
      await monitoredFetch("https://example.com/down");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TypeError);
    const entry = state().networks?.[0];
    expect(entry?.status).toBe("error");
    expect(entry?.error).toBe("Network request failed");
    expect(typeof entry?.duration).toBe("number");
  });

  it("notifies subscribers when a request starts and when it changes", async () => {
    const statuses: string[] = [];
    state().subscribeNetwork?.((entry) => {
      statuses.push(entry.status);
    });
    await monitoredFetch("https://example.com/a");
    expect(statuses[0]).toBe("pending");
    expect(statuses).toContain("success");
  });

  it("keeps only the latest maxNetworks requests", async () => {
    install({ maxNetworks: 2 });
    for (let i = 0; i < 4; i++)
      await monitoredFetch(`https://example.com/${i}`);
    const networks = state().networks ?? [];
    expect(networks.map((entry) => entry.url)).toEqual([
      "https://example.com/2",
      "https://example.com/3",
    ]);
    expect(state().networksMap?.size).toBe(2);
  });

  it("drops the oldest requests once bodies pass the total budget", async () => {
    const body = "a".repeat(MAX_BODY_LENGTH);
    const count = MAX_TOTAL_BODY_LENGTH / MAX_BODY_LENGTH + 3;
    for (let i = 0; i < count; i++) {
      await monitoredFetch(`https://example.com/${i}`, {
        method: "POST",
        body,
      });
    }
    const networks = state().networks ?? [];
    const total = networks.reduce(
      (sum, entry) =>
        sum +
        (entry.requestBody?.length ?? 0) +
        (entry.responseBody?.length ?? 0),
      0,
    );
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_BODY_LENGTH);
    expect(networks.length).toBeLessThan(count);
    expect(networks[networks.length - 1]?.url).toBe(
      `https://example.com/${count - 1}`,
    );
    expect(state().networksMap?.size).toBe(networks.length);
  });

  it("does not bring back a request cleared while it was in flight", async () => {
    let release: (response: Response) => void = () => {};
    stub = () =>
      new Promise<Response>((resolve) => {
        release = resolve;
      });
    const pending = monitoredFetch("https://example.com/cleared");
    await tick();
    const current = state();
    current.networks = [];
    current.networksMap?.clear();
    release(json('{"late":true}'));
    await pending;
    await tick();
    expect(current.networks).toEqual([]);
    expect(current.networksMap?.size).toBe(0);
  });
});
