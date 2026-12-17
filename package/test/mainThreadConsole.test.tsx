// Runs the main-thread console in ReactLynx's dual-thread testing environment.
// "main thread" functions go through the real worklet transform, and values
// cross the threads through the real runOnBackground. A main-thread function
// that calls a helper defined outside it fails here like it does in an app.
import { runOnMainThread } from "@lynx-js/react";
import {
  fireEvent,
  render,
  waitSchedule,
} from "@lynx-js/react/testing-library";
import { beforeAll, describe, expect, it } from "@rstest/core";
import _setupMainThreadConsole from "../src/setup/_setupMainThreadConsole";
import { MAIN_THREAD_FUNCTION } from "../src/shared/mainThreadArgs";
import type { LogEntry } from "../src/types";

// Only JSON crosses runOnMainThread, so every value is built on the main
// thread. Each case logs between "__start__" and "__end__" markers.
const logCase = (name: string): void => {
  "main thread";
  const log = console.log;
  const toBigInt = (globalThis as unknown as { BigInt: (v: string) => unknown })
    .BigInt;
  const nest = (levels: number): Record<string, unknown> => {
    const root: Record<string, unknown> = {};
    let cur = root;
    for (let i = 0; i < levels; i++) {
      const next: Record<string, unknown> = {};
      cur.c = next;
      cur = next;
    }
    return root;
  };

  log("__start__", name);
  switch (name) {
    case "json":
      log("text", true, 42, null);
      break;
    case "numbers":
      log(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0);
      break;
    case "undefined":
      log(undefined, { a: undefined }, [undefined, 1]);
      break;
    case "bigint":
      log(toBigInt("12345678901234567890"));
      break;
    case "symbol":
      log(Symbol("id"), Symbol());
      break;
    case "functions": {
      function namedFn() {}
      log(namedFn, () => {});
      break;
    }
    case "builtins":
      log(
        new Date(0),
        new Date(Number.NaN),
        /ab+c/gi,
        new Map<unknown, unknown>([
          ["a", Number.NaN],
          [1, { b: undefined }],
        ]),
        new Set([1, "x"]),
      );
      break;
    case "sparse": {
      const sparse: unknown[] = [];
      sparse[0] = "a";
      sparse[3] = "d";
      log(sparse);
      break;
    }
    case "errors": {
      const error = new TypeError("bad type") as TypeError & {
        code?: number;
        cause?: unknown;
      };
      error.code = 42;
      error.cause = new Error("root");
      class HttpError extends Error {}
      const custom = new HttpError("not found");
      custom.name = "NotFound";
      log(error, custom);
      break;
    }
    case "objects": {
      class Foo {
        a = 1;
      }
      const bare = Object.create(null) as Record<string, unknown>;
      bare.a = 1;
      const shared = { v: 1 };
      const circular: Record<string, unknown> = { a: shared, b: shared };
      circular.self = circular;
      log(
        new Foo(),
        bare,
        JSON.parse('{"__proto__": {"polluted": true}}'),
        circular,
        ["N", "NaN"],
        { x: ["D", 0] },
      );
      break;
    }
    case "throwingGetter":
      log({
        get boom(): never {
          throw new Error("getter");
        },
      });
      break;
    case "deep":
      log(nest(15));
      break;
    case "deepContainers": {
      class Foo {}
      const root = nest(9);
      let cur = root;
      for (let i = 0; i < 9; i++) cur = cur.c as Record<string, unknown>;
      cur.foo = new Foo();
      cur.list = [1, 2];
      cur.map = new Map([[1, 2]]);
      cur.set = new Set([1]);
      log(root);
      break;
    }
    case "bigArray":
      log(Array.from({ length: 100000 }, (_, i) => i));
      break;
    case "bigObject": {
      const obj: Record<string, number> = {};
      for (let i = 0; i < 6000; i++) obj[`k${i}`] = i;
      log(obj);
      break;
    }
    case "sharedBudget":
      log(
        Array.from({ length: 10000 }, (_, i) => i),
        { a: 1 },
      );
      log({ a: 1 });
      break;
    case "dag": {
      let node: Record<string, unknown> = { v: 0 };
      for (let i = 0; i < 40; i++) node = { a: node, b: node };
      log(node);
      break;
    }
  }
  log("__end__", name);
};

const CASES = [
  "json",
  "numbers",
  "undefined",
  "bigint",
  "symbol",
  "functions",
  "builtins",
  "sparse",
  "errors",
  "objects",
  "throwingGetter",
  "deep",
  "deepContainers",
  "bigArray",
  "bigObject",
  "sharedBudget",
  "dag",
];

const isMarker = (entry: LogEntry, marker: string, name: string) =>
  entry.args[0] === marker && entry.args[1] === name;

// The args of each console.log call, by case
const results = new Map<string, unknown[][]>();

// All cases run in one render: runOnBackground handles from the setup stay
// valid only while the component that ran it is mounted
beforeAll(async () => {
  const logs: LogEntry[] = [];
  globalThis.__LYNX_CONSOLE__ = { state: { logs, maxLogs: 1000 } };
  let failure: unknown;
  let done = false;
  const Runner = () => (
    <view
      bindtap={async () => {
        try {
          await runOnMainThread(_setupMainThreadConsole)();
          for (const name of CASES) await runOnMainThread(logCase)(name);
        } catch (error) {
          failure = error;
        } finally {
          done = true;
        }
      }}
    >
      <text>run</text>
    </view>
  );
  const { container } = render(<Runner />, {
    enableMainThread: true,
    enableBackgroundThread: true,
  });
  fireEvent.tap(container.firstChild as Element, {});
  const last = CASES[CASES.length - 1] as string;
  for (
    let i = 0;
    i < 500 && !(done && logs.some((e) => isMarker(e, "__end__", last)));
    i++
  ) {
    await waitSchedule();
  }
  if (failure) throw failure;
  for (const name of CASES) {
    const start = logs.findIndex((e) => isMarker(e, "__start__", name));
    const end = logs.findIndex((e) => isMarker(e, "__end__", name));
    if (start < 0 || end < start) continue;
    results.set(
      name,
      logs.slice(start + 1, end).map((entry) => entry.args),
    );
  }
});

const runCase = (name: string): unknown[][] => {
  const calls = results.get(name);
  if (!calls) throw new Error(`case "${name}" did not finish`);
  return calls;
};

const firstArgs = (name: string): unknown[] => {
  const [args] = runCase(name);
  if (!args) throw new Error(`case "${name}" logged nothing`);
  return args;
};

describe("primitives", () => {
  it("passes JSON values through", () => {
    expect(firstArgs("json")).toEqual(["text", true, 42, null]);
  });

  it("keeps numbers JSON can't carry", () => {
    const [nan, inf, negInf, negZero] = firstArgs("numbers");
    expect(nan).toBeNaN();
    expect(inf).toBe(Number.POSITIVE_INFINITY);
    expect(negInf).toBe(Number.NEGATIVE_INFINITY);
    expect(Object.is(negZero, -0)).toBe(true);
  });

  it("keeps undefined, also inside objects and arrays", () => {
    const [value, obj, list] = firstArgs("undefined");
    expect(value).toBeUndefined();
    expect(Object.keys(obj as object)).toEqual(["a"]);
    expect(list).toEqual([undefined, 1]);
  });

  it("keeps BigInt", () => {
    const [value] = firstArgs("bigint");
    expect(typeof value).toBe("bigint");
    expect(String(value)).toBe("12345678901234567890");
  });

  it("keeps a symbol's description", () => {
    const [named, bare] = firstArgs("symbol");
    expect(String(named)).toBe("Symbol(id)");
    expect(String(bare)).toBe("Symbol()");
  });
});

describe("functions", () => {
  it("sends only the name and renders as ƒ name()", () => {
    const [named, anonymous] = firstArgs("functions");
    expect(typeof named).toBe("function");
    expect(String(named)).toBe("ƒ namedFn()");
    expect((named as Record<symbol, unknown>)[MAIN_THREAD_FUNCTION]).toBe(true);
    expect(String(anonymous)).toBe("ƒ anonymous()");
  });
});

describe("built-in objects", () => {
  it("keeps Date, RegExp, Map and Set", () => {
    const [date, invalid, re, map, set] = firstArgs("builtins");
    expect(date).toBeInstanceOf(Date);
    expect((date as Date).getTime()).toBe(0);
    expect((invalid as Date).getTime()).toBeNaN();
    expect(re).toBeInstanceOf(RegExp);
    expect([(re as RegExp).source, (re as RegExp).flags]).toEqual([
      "ab+c",
      "gi",
    ]);
    expect(map).toBeInstanceOf(Map);
    expect((map as Map<unknown, unknown>).get("a")).toBeNaN();
    expect((map as Map<unknown, unknown>).get(1)).toEqual({ b: undefined });
    expect([...(set as Set<unknown>)]).toEqual([1, "x"]);
  });

  it("keeps holes in sparse arrays", () => {
    const [sparse] = firstArgs("sparse");
    const out = sparse as unknown[];
    expect(out).toHaveLength(4);
    expect(1 in out).toBe(false);
    expect(out[3]).toBe("d");
  });
});

describe("errors", () => {
  it("restores errors with message, stack, cause, fields and class", () => {
    const [error, custom] = firstArgs("errors");
    const typed = error as TypeError & { code?: number; cause?: unknown };
    expect(typed).toBeInstanceOf(TypeError);
    expect(typed.message).toBe("bad type");
    expect(typed.stack).toContain("bad type");
    expect(typed.code).toBe(42);
    expect(typed.cause).toBeInstanceOf(Error);
    expect((typed.cause as Error).message).toBe("root");

    const http = custom as Error;
    expect(http).toBeInstanceOf(Error);
    expect(http.constructor.name).toBe("HttpError");
    expect(http.name).toBe("NotFound");
    expect(http.message).toBe("not found");
  });
});

describe("objects", () => {
  it("keeps class names, plain objects and own __proto__ keys", () => {
    const [foo, bare, proto, circular, tagLike, nestedTagLike] =
      firstArgs("objects");
    expect((foo as object).constructor.name).toBe("Foo");
    expect((foo as { a: number }).a).toBe(1);
    expect(bare).toEqual({ a: 1 });
    expect(Object.keys(proto as object)).toEqual(["__proto__"]);
    expect(Object.getPrototypeOf(proto)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const cyclic = circular as Record<string, unknown>;
    expect(cyclic.self).toBe("[Circular]");
    expect(cyclic.a).toEqual({ v: 1 });
    expect(cyclic.b).toEqual({ v: 1 });

    expect(tagLike).toEqual(["N", "NaN"]);
    expect(nestedTagLike).toEqual({ x: ["D", 0] });
  });

  it("falls back to String(arg) when encoding throws", () => {
    expect(firstArgs("throwingGetter")).toEqual(["[object Object]"]);
  });
});

describe("limits", () => {
  it("stops at 10 levels deep", () => {
    let out = firstArgs("deep")[0];
    let depth = 0;
    while (typeof out === "object" && out !== null) {
      out = (out as Record<string, unknown>).c;
      depth++;
    }
    expect(depth).toBe(10);
    expect(out).toBe("[Object]");
  });

  it("names containers past the depth limit", () => {
    let out = firstArgs("deepContainers")[0] as Record<string, unknown>;
    for (let i = 0; i < 9; i++) out = out.c as Record<string, unknown>;
    expect(out).toEqual({
      foo: "[Foo]",
      list: "[Array(2)]",
      map: "[Map(1)]",
      set: "[Set(1)]",
    });
  });

  it("stops at 5000 values per console call", () => {
    const list = firstArgs("bigArray")[0] as unknown[];
    expect(list).toHaveLength(5000);
    expect(list[list.length - 1]).toBe("… 95001 more");

    const obj = firstArgs("bigObject")[0] as Record<string, unknown>;
    expect(obj["…"]).toBe("… 1001 more");
  });

  it("shares the budget across args and resets it per call", () => {
    const [first, second] = runCase("sharedBudget");
    expect(first?.[1]).toBe("[Object]");
    expect(second).toEqual([{ a: 1 }]);
  });

  it("encodes a wide DAG of shared references", () => {
    const [node] = firstArgs("dag");
    expect(typeof node).toBe("object");
  });
});
