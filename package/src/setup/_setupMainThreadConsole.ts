import { runOnBackground } from "@lynx-js/react";
import { stringify as devalueStringify } from "devalue" with {
  runtime: "shared",
};
import { parse as devalueParse } from "devalue";
import { MAX_LOG_ENTRIES, pushCapped } from "../shared/limits";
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

  const LOG_METHODS: LogLevel[] = ["log", "warn", "error", "info"];
  const LOG_ID_PREFIX = "main-thread";

  const serializeArgs = (args: unknown[]): string[] => {
    return args.map((arg) => {
      try {
        return devalueStringify(arg);
      } catch {
        return devalueStringify(String(arg));
      }
    });
  };

  const generateLogId = (): string => {
    return `${LOG_ID_PREFIX}-${Date.now()}-${Math.random()}`;
  };

  // Main Thread에서 Background Thread로 로그 전송하는 함수
  const sendLogToBackground = runOnBackground((entry: LogEntry): void => {
    const state = globalThis.__LYNX_CONSOLE__?.state;
    if (!state) return;

    // devalue 문자열을 원래 타입으로 복원
    entry.args = entry.args.map((arg) => {
      if (typeof arg !== "string") {
        throw new Error(
          `[LynxConsole] Expected devalue string, got ${typeof arg}`,
        );
      }
      return devalueParse(arg);
    });

    if (state.logs) {
      pushCapped(state.logs, entry, state.maxLogs ?? MAX_LOG_ENTRIES);
    }
    state.logListeners?.forEach((listener) => {
      listener(entry);
    });
  });

  const originalConsole = globalThis.console;

  const originalMethods = {
    log: originalConsole.log.bind(originalConsole),
    warn: originalConsole.warn.bind(originalConsole),
    error: originalConsole.error.bind(originalConsole),
    info: originalConsole.info.bind(originalConsole),
  };

  // web lynx-core의 "NYI: ..." 노이즈 로그 필터 (main thread 제약으로 인라인)
  const isUnimplementedApiNoise = (args: unknown[]): boolean => {
    return (
      typeof SystemInfo !== "undefined" &&
      (SystemInfo.platform as string) === "web" &&
      typeof args[0] === "string" &&
      args[0].startsWith("NYI: ") &&
      args[0].includes("lynx-core")
    );
  };

  // Main Thread console 오버라이드
  LOG_METHODS.forEach((method) => {
    const original = originalMethods[method];
    originalConsole[method] = ((...args: unknown[]) => {
      if (isUnimplementedApiNoise(args)) return;
      // 원본 console 호출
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

  originalConsole.log(
    "%cLynxConsole%c Main thread console initialized",
    "padding:1px 4px;border-radius:3px;font-weight:bold;background:#edfaf6;color:#10ab7d",
    "",
  );
};

export default _setupMainThreadConsole;
