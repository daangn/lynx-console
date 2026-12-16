import { ensureConsoleStructure } from "../shared/ensureConsoleStructure";
import { isWebPlatform } from "../shared/isWebPlatform";
import {
  MAX_NETWORK_ENTRIES,
  MAX_TOTAL_BODY_LENGTH,
  normalizeLimit,
  pushCapped,
  truncateBody,
} from "../shared/limits";
import type { NetworkEntry, NetworkMonitorOptions } from "../types";
import {
  formatBrandConsoleArgs,
  formatNetworkConsoleArgs,
  formatNetworkPlain,
} from "../utils/consoleStyle";
import { emitMonitorLog } from "./setupLogMonitor";
import {
  isStreamingResponse,
  STREAMING_BODY_PLACEHOLDER,
  tapStreamingBody,
} from "./tapStreamingBody";

const generateNetworkId = (): string => {
  return `network-${Date.now()}-${Math.random()}`;
};

const extractUrl = (input: RequestInfo | URL): string => {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url;
};

const extractMethod = (
  input: RequestInfo | URL,
  init?: RequestInit,
): string | undefined => {
  if (init?.method) return init.method;
  if (typeof input === "object" && "method" in input) {
    return (input as Request).method;
  }
  return "GET";
};

const extractHeaders = (
  headers: HeadersInit | undefined,
): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!headers) return result;

  try {
    if (headers instanceof Headers) {
      headers.forEach((value, key) => {
        result[key] = value;
      });
    } else if (Array.isArray(headers)) {
      headers.forEach(([key, value]) => {
        result[key] = value;
      });
    } else {
      Object.entries(headers).forEach(([key, value]) => {
        result[key] = value;
      });
    }
  } catch (error) {
    console.error("[LynxConsole] Failed to extract headers:", error);
  }

  return result;
};

const mergeRequestHeaders = (
  input: RequestInfo | URL,
  init?: RequestInit,
): Record<string, string> => {
  const merged: Record<string, string> = {};

  // Request 객체나 URL 객체에서 헤더 추출
  if (typeof input === "object" && "headers" in input) {
    Object.assign(merged, extractHeaders(input.headers as HeadersInit));
  }

  // RequestInit에서 헤더 추출 (나중 값이 우선)
  if (init?.headers) {
    Object.assign(merged, extractHeaders(init.headers));
  }

  return merged;
};

const emitNetworkLog = (entry: NetworkEntry, plain: boolean): void => {
  const summary = plain
    ? [formatNetworkPlain(entry)]
    : formatNetworkConsoleArgs(entry);
  emitMonitorLog(entry.status === "error" ? "error" : "info", [
    ...summary,
    entry,
  ]);
};

const bodyLength = (entry: NetworkEntry): number =>
  (entry.requestBody?.length ?? 0) + (entry.responseBody?.length ?? 0);

// 최신 요청부터 본문 길이를 더해서, MAX_TOTAL_BODY_LENGTH 를 넘기 직전까지만 남겨요. 최신 요청 하나는 항상 남겨요
const enforceBodyBudget = (
  networks: NetworkEntry[],
  networksMap: Map<string, NetworkEntry>,
): void => {
  let total = 0;
  let keepFrom = networks.length;
  for (let i = networks.length - 1; i >= 0; i--) {
    const entry = networks[i];
    if (!entry) continue;
    total += bodyLength(entry);
    if (total > MAX_TOTAL_BODY_LENGTH && keepFrom < networks.length) break;
    keepFrom = i;
  }
  for (const old of networks.splice(0, keepFrom)) networksMap.delete(old.id);
};

const addNetworkEntry = (entry: NetworkEntry): void => {
  const state = globalThis.__LYNX_CONSOLE__?.state;
  if (!state?.networks || !state?.networksMap || !state?.networkListeners) {
    console.error(
      "[LynxConsole] Cannot add network entry: Network monitor not initialized. Call initNetworkMonitor() first.",
    );
    return;
  }

  const evicted = pushCapped(
    state.networks,
    entry,
    state.maxNetworks ?? MAX_NETWORK_ENTRIES,
  );
  for (const old of evicted) state.networksMap.delete(old.id);
  state.networksMap.set(entry.id, entry);
  enforceBodyBudget(state.networks, state.networksMap);

  state.networkListeners.forEach((listener) => {
    listener(entry);
  });
};

const updateNetworkEntry = (
  id: string,
  updates: Partial<NetworkEntry>,
): void => {
  const state = globalThis.__LYNX_CONSOLE__?.state;
  if (!state?.networks || !state?.networksMap || !state?.networkListeners) {
    console.error(
      "[LynxConsole] Cannot update network entry: Network monitor not initialized. Call initNetworkMonitor() first.",
    );
    return;
  }

  const existingEntry = state.networksMap.get(id);
  if (!existingEntry) return;

  const updatedEntry = { ...existingEntry, ...updates };

  const index = state.networks.findIndex((entry) => entry.id === id);
  if (index !== -1) {
    state.networks[index] = updatedEntry;
  }

  state.networksMap.set(id, updatedEntry);
  if (updates.responseBody !== undefined) {
    enforceBodyBudget(state.networks, state.networksMap);
  }

  state.networkListeners.forEach((listener) => {
    listener(updatedEntry);
  });
};

const readResponseBody = async (
  response: Response,
  mimeType: string | undefined,
): Promise<string> => {
  try {
    const isJson =
      mimeType === "application/json" || mimeType?.endsWith("+json");
    if (isJson || mimeType?.includes("text")) {
      return truncateBody(await response.clone().text());
    }
    return "";
  } catch (error) {
    console.error("[LynxConsole] Error reading response body:", error);
    return `[Unable to read response body] ${error}`;
  }
};

export const initNetworkMonitor = (options?: NetworkMonitorOptions) => {
  const consoleMode = options?.console ?? true;
  const emitToConsole = consoleMode !== false;
  const plainConsole = consoleMode === "plain";

  if (isWebPlatform ? !globalThis.fetch : !lynx.fetch) {
    console.warn(
      "[LynxConsole] lynx.fetch not available, skipping network monitor",
    );
    return;
  }

  const { state } = ensureConsoleStructure();

  if (state.networks !== undefined) {
    console.warn("[LynxConsole] Network monitor already initialized");
    return;
  }

  type NetworkListener = (entry: NetworkEntry) => void;
  state.networks = [];
  state.maxNetworks = normalizeLimit(options?.maxNetworks, MAX_NETWORK_ENTRIES);
  state.networksMap = new Map();
  state.networkListeners = new Set();
  state.subscribeNetwork = (listener: NetworkListener) => {
    state.networkListeners?.add(listener);
    return () => {
      state.networkListeners?.delete(listener);
    };
  };

  // web의 lynx.fetch는 LynxFetchModule이 없어 동작하지 않으므로 worker fetch를 써요
  const originalFetch = isWebPlatform
    ? (globalThis.fetch.bind(globalThis) as typeof fetch)
    : fetch.bind(lynx);

  const monitoredFetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const id = generateNetworkId();
    const startTime = Date.now();
    const url = extractUrl(input);
    const method = extractMethod(input, init);

    const requestHeaders = mergeRequestHeaders(input, init);

    // Request body 처리
    let requestBody: string | undefined;
    if (init?.body) {
      if (typeof init.body === "string") {
        requestBody = init.body;
      } else if (init.body instanceof URLSearchParams) {
        requestBody = init.body.toString();
      } else {
        // Lynx가 지원하지 않는 타입이거나 알 수 없는 타입
        requestBody = String(init.body);
      }
    }

    const pendingEntry: NetworkEntry = {
      id,
      url,
      method: method || "default",
      status: "pending",
      startTime,
      requestHeaders,
      requestBody: truncateBody(requestBody ?? ""),
    };
    addNetworkEntry(pendingEntry);

    const settledEntry = (updates: Partial<NetworkEntry>): NetworkEntry =>
      state.networksMap?.get(id) ?? { ...pendingEntry, ...updates };

    try {
      const response = await originalFetch(input, init);
      const endTime = Date.now();

      const responseHeaders: Record<string, string> = {};
      let contentType: string | undefined;
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
        if (key.toLowerCase() === "content-type") contentType = value;
      });
      const mimeType = contentType?.split(";")[0]?.trim().toLowerCase();

      let responseBody: string;
      if (isStreamingResponse(response, mimeType)) {
        responseBody = STREAMING_BODY_PLACEHOLDER;
        tapStreamingBody(response, (body) => {
          if (!state.networksMap?.has(id)) return false;
          updateNetworkEntry(id, { responseBody: body });
          return true;
        });
      } else {
        responseBody = await readResponseBody(response, mimeType);
      }

      const completion: Partial<NetworkEntry> = {
        status: "success",
        statusCode: response.status,
        statusText: response.statusText,
        endTime,
        duration: endTime - startTime,
        responseHeaders,
        responseBody,
      };
      updateNetworkEntry(id, completion);

      if (emitToConsole) {
        emitNetworkLog(settledEntry(completion), plainConsole);
      }

      return response;
    } catch (error) {
      const endTime = Date.now();
      const failure: Partial<NetworkEntry> = {
        status: "error",
        endTime,
        duration: endTime - startTime,
        error: error instanceof Error ? error.message : String(error),
      };
      updateNetworkEntry(id, failure);

      if (emitToConsole) {
        emitNetworkLog(settledEntry(failure), plainConsole);
      }

      throw error;
    }
  };

  if (isWebPlatform) {
    globalThis.fetch = monitoredFetch as typeof globalThis.fetch;
    if (lynx.fetch) {
      lynx.fetch = monitoredFetch as typeof lynx.fetch;
    }
  } else {
    // biome-ignore lint/suspicious/noTsIgnore: to assign fetch to global functionfetch
    // @ts-ignore
    // biome-ignore lint/suspicious/noGlobalAssign: to assign fetch to global functionfetch fetch
    fetch = monitoredFetch as typeof fetch;

    //fetch 대신 lynx.fetch를 사용하는 경우에도 모니터링 되도록 설정
    lynx.fetch = monitoredFetch as typeof lynx.fetch;
  }

  console.log(...formatBrandConsoleArgs("Network monitoring initialized"));
};
