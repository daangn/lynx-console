import { runOnBackground } from "@lynx-js/react";
import { MAX_LOG_ENTRIES, pushCapped } from "../shared/limits";
import { decodeMainThreadArg } from "../shared/mainThreadArgs";
import type { LogEntry, LogLevel } from "../types";

const _setupMainThreadConsole = (): void => {
  "main thread";

  //IMPORTANT: do not use external functions in main thread
  if (!globalThis.__LYNX_CONSOLE__) globalThis.__LYNX_CONSOLE__ = {};
  const lynxConsole = globalThis.__LYNX_CONSOLE__;

  if (lynxConsole.mainThreadInitialized) {
    console.warn("[LynxConsole] Main thread console already initialized");
    return;
  }

  const LOG_METHODS: LogLevel[] = ["log", "warn", "error", "info", "debug"];
  const LOG_ID_PREFIX = "main-thread";

  // Encode args into a shape runOnBackground can pass as JSON.
  // The format and decoder live in shared/mainThreadArgs.ts. Change both together.
  // Encoding runs synchronously on the main thread, so it stops at
  // MAX_DEPTH levels and MAX_VALUES values per console call. Anything past
  // that becomes a text placeholder such as `[Object]` or `… 3 more`.
  const MAX_DEPTH = 10;
  const MAX_VALUES = 5000;
  let budget = 0;

  const classNameOf = (obj: object): string => {
    const proto = Object.getPrototypeOf(obj);
    const ctor = proto?.constructor;
    return typeof ctor === "function" ? String(ctor.name) : "";
  };

  const encodeArg = (value: unknown, parents: object[]): unknown => {
    budget--;
    switch (typeof value) {
      case "string":
      case "boolean":
        return value;
      case "number":
        return Number.isFinite(value) && (value !== 0 || 1 / value > 0)
          ? value
          : ["N", value === 0 ? "-0" : String(value)];
      case "undefined":
        return ["u"];
      case "bigint":
        return ["B", String(value)];
      case "symbol":
        return [
          "Y",
          value.description === undefined ? null : value.description,
        ];
      case "function":
        return ["F", value.name];
    }
    if (value === null) return null;
    const obj = value as Record<string, unknown>;
    if (parents.indexOf(obj) !== -1) return ["C"];
    if (parents.length >= MAX_DEPTH || budget < 0) {
      if (Array.isArray(obj)) return `[Array(${obj.length})]`;
      if (obj instanceof Map) return `[Map(${obj.size})]`;
      if (obj instanceof Set) return `[Set(${obj.size})]`;
      return `[${classNameOf(obj) || "Object"}]`;
    }
    parents.push(obj);
    try {
      const sub = (item: unknown): unknown => encodeArg(item, parents);
      const more = (count: number): string => `… ${count} more`;
      if (Array.isArray(obj)) {
        const keys = Object.keys(obj);
        if (keys.length >= obj.length) {
          const items: unknown[] = [];
          for (let i = 0; i < obj.length; i++) {
            if (budget <= 0) {
              items.push(more(obj.length - i));
              break;
            }
            items.push(sub(obj[i]));
          }
          return ["A", items];
        }
        const entries: unknown[] = [];
        for (const key of keys) {
          if (budget <= 0) break;
          const index = Number(key);
          if (String(index) === key && index < obj.length) {
            entries.push([index, sub(obj[index])]);
          }
        }
        return ["a", obj.length, entries];
      }
      if (obj instanceof Date) return ["D", sub(obj.getTime())];
      if (obj instanceof RegExp) return ["R", obj.source, obj.flags];
      if (obj instanceof Map) {
        const entries: unknown[] = [];
        let skipped = 0;
        obj.forEach((item, key) => {
          if (budget <= 0) skipped++;
          else entries.push([sub(key), sub(item)]);
        });
        if (skipped) entries.push([more(skipped), ["u"]]);
        return ["M", entries];
      }
      if (obj instanceof Set) {
        const items: unknown[] = [];
        let skipped = 0;
        obj.forEach((item) => {
          if (budget <= 0) skipped++;
          else items.push(sub(item));
        });
        if (skipped) items.push(more(skipped));
        return ["S", items];
      }
      const isError = obj instanceof Error;
      const props: Record<string, unknown> = Object.create(null);
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i] as string;
        if (
          isError &&
          (key === "name" ||
            key === "message" ||
            key === "stack" ||
            key === "cause")
        ) {
          continue;
        }
        if (budget <= 0) {
          props["…"] = more(keys.length - i);
          break;
        }
        props[key] = sub(obj[key]);
      }
      const className = classNameOf(obj);
      if (isError) {
        const error = obj as unknown as Error;
        const encoded: unknown[] = [
          "E",
          className,
          String(error.name),
          String(error.message),
          error.stack === undefined ? null : String(error.stack),
          props,
        ];
        if ("cause" in error) encoded.push(sub(error.cause));
        return encoded;
      }
      if (!className || className === "Object") return props;
      return ["O", className, props];
    } finally {
      parents.pop();
    }
  };

  const serializeArgs = (args: unknown[]): unknown[] => {
    budget = MAX_VALUES;
    return args.map((arg) => {
      try {
        return encodeArg(arg, []);
      } catch {
        try {
          return String(arg);
        } catch {
          return "[Unserializable]";
        }
      }
    });
  };

  const generateLogId = (): string => {
    return `${LOG_ID_PREFIX}-${Date.now()}-${Math.random()}`;
  };

  // Sends a log entry from the main thread to the background thread
  const sendLogToBackground = runOnBackground((entry: LogEntry): void => {
    const state = globalThis.__LYNX_CONSOLE__?.state;
    if (!state) return;

    // Restore args encoded on the main thread to their original types
    entry.args = entry.args.map(decodeMainThreadArg);

    if (state.logs) {
      pushCapped(state.logs, entry, state.maxLogs ?? MAX_LOG_ENTRIES);
    }
    state.logListeners?.forEach((listener) => {
      listener(entry);
    });
  });

  const originalConsole = globalThis.console;

  const originalLog = originalConsole.log.bind(originalConsole);
  const originalMethods = {
    log: originalLog,
    warn: originalConsole.warn.bind(originalConsole),
    error: originalConsole.error.bind(originalConsole),
    info: originalConsole.info.bind(originalConsole),
    debug:
      typeof originalConsole.debug === "function"
        ? originalConsole.debug.bind(originalConsole)
        : originalLog,
  };

  // Filters web lynx-core's noisy "NYI: ..." logs (inlined due to main-thread limits)
  const isUnimplementedApiNoise = (args: unknown[]): boolean => {
    return (
      typeof SystemInfo !== "undefined" &&
      (SystemInfo.platform as string) === "web" &&
      typeof args[0] === "string" &&
      args[0].startsWith("NYI: ") &&
      args[0].includes("lynx-core")
    );
  };

  // Override the main-thread console
  LOG_METHODS.forEach((method) => {
    const original = originalMethods[method];
    originalConsole[method] = ((...args: unknown[]) => {
      if (isUnimplementedApiNoise(args)) return;
      // Call the original console
      original(...args);

      const serializedArgs = serializeArgs(args);
      const timestamp = Date.now();
      const id = generateLogId();

      sendLogToBackground({
        id,
        level: method,
        message: "",
        timestamp,
        args: serializedArgs,
      });
    }).bind(originalConsole);
  });

  lynxConsole.mainThreadInitialized = true;

  originalConsole.log("[LynxConsole] Main thread console initialized");
};

export default _setupMainThreadConsole;
