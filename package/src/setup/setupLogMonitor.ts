import { ensureConsoleStructure } from "../shared/ensureConsoleStructure";
import { isWebPlatform } from "../shared/isWebPlatform";
import { MAX_LOG_ENTRIES, normalizeLimit, pushCapped } from "../shared/limits";
import type { LogEntry, LogLevel, LogMonitorOptions } from "../types";

type LogListener = (entry: LogEntry) => void;

const LOG_METHODS: LogLevel[] = ["log", "warn", "error", "info", "debug"];
const LOG_ID_PREFIX = "background-thread";

// web lynx-core가 미구현 API 호출 시 찍는 "NYI: ..." 노이즈 로그인지 확인해요
const isUnimplementedApiNoise = (args: unknown[]): boolean => {
  return (
    isWebPlatform &&
    typeof args[0] === "string" &&
    args[0].startsWith("NYI: ") &&
    args[0].includes("lynx-core")
  );
};

const generateLogId = (): string => {
  return `${LOG_ID_PREFIX}-${Date.now()}-${Math.random()}`;
};

const createLogEntry = (method: LogLevel, args: unknown[]): LogEntry => {
  return {
    id: generateLogId(),
    level: method,
    message: "",
    timestamp: Date.now(),
    args,
  };
};

const addLogEntry = (entry: LogEntry): void => {
  const state = globalThis.__LYNX_CONSOLE__?.state;
  if (!state?.logs || !state?.logListeners) {
    console.error(
      "[LynxConsole] Cannot add log entry: Log monitor not initialized. Call initLogMonitor() first.",
    );
    return;
  }

  pushCapped(state.logs, entry, state.maxLogs ?? MAX_LOG_ENTRIES);
  state.logListeners.forEach((listener) => {
    listener(entry);
  });
};

// Background Thread: Log monitoring 초기화
export const initLogMonitor = (options?: LogMonitorOptions) => {
  "background only";

  const { lynxConsole, state } = ensureConsoleStructure();

  if (lynxConsole.originalConsole) {
    console.warn("[LynxConsole] Log monitor already initialized");
    return;
  }

  const originalConsole = globalThis.console;
  const log = originalConsole.log.bind(originalConsole);
  lynxConsole.originalConsole = {
    log,
    warn: originalConsole.warn.bind(originalConsole),
    error: originalConsole.error.bind(originalConsole),
    info: originalConsole.info.bind(originalConsole),
    // A runtime without console.debug still gets the entry; the native output falls back to log
    debug:
      typeof originalConsole.debug === "function"
        ? originalConsole.debug.bind(originalConsole)
        : log,
  };

  state.logs = [];
  state.maxLogs = normalizeLimit(options?.maxLogs, MAX_LOG_ENTRIES);
  state.logListeners = new Set();
  state.logSubscribe = (listener: LogListener) => {
    state.logListeners?.add(listener);
    return () => {
      state.logListeners?.delete(listener);
    };
  };

  // Background Thread console 오버라이드
  LOG_METHODS.forEach((method) => {
    globalThis.console[method] = ((...args: unknown[]) => {
      if (isUnimplementedApiNoise(args)) return;
      lynxConsole.originalConsole?.[method](...args);
      const entry = createLogEntry(method, args);
      addLogEntry(entry);
    }).bind(globalThis.console);
  });

  lynxConsole.originalConsole?.log("[LynxConsole] Log monitoring initialized");
};
