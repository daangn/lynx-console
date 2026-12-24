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

  if (state.networks.length === 0) state.networksStartTime = entry.startTime;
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
  if (updates.requestBody !== undefined || updates.responseBody !== undefined) {
    enforceBodyBudget(state.networks, state.networksMap);
  }

  state.networkListeners.forEach((listener) => {
    listener(updatedEntry);
  });
};

const isTextMimeType = (mimeType: string | undefined): boolean =>
  mimeType === "application/json" ||
  !!mimeType?.endsWith("+json") ||
  !!mimeType?.includes("text");

// The body is read from a copy, so the page gets its response without waiting for it
const readResponseBody = async (
  copy: Response,
  signal: AbortSignal | null | undefined,
): Promise<string> => {
  try {
    return truncateBody(await copy.text());
  } catch (error) {
    // The page cancelled the request while the copy was still being read
    if (
      signal?.aborted ||
      (error as Error | undefined)?.name === "AbortError"
    ) {
      return "";
    }
    console.error("[LynxConsole] Error reading response body:", error);
    return `[Unable to read response body] ${error}`;
  }
};

const BINARY_BODY_PLACEHOLDER = "[binary body]";

const byteLengthOf = (value: unknown): number | undefined => {
  if (typeof ArrayBuffer === "undefined") return undefined;
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  return undefined;
};

export const formatRequestBody = (body: unknown): string | undefined => {
  if (body === undefined || body === null) return undefined;
  if (typeof body === "string") return body;
  if (
    typeof URLSearchParams !== "undefined" &&
    body instanceof URLSearchParams
  ) {
    return body.toString();
  }
  const bytes = byteLengthOf(body);
  if (bytes !== undefined) return `[binary body: ${bytes} bytes]`;

  const text = String(body);
  if (text !== "[object Object]") return text;
  // fetch sends a plain object as the literal "[object Object]". Keep that
  // visible and add the contents so the missing JSON.stringify is easy to spot
  try {
    return `${text} ${JSON.stringify(body)}`;
  } catch {
    return text;
  }
};

// A Request passed as fetch(request) carries its own body. Read it from a copy
// made before the real fetch consumes it
const cloneRequestWithBody = (
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  method: string | undefined,
): Request | undefined => {
  if (init?.body !== undefined && init.body !== null) return undefined;
  if (typeof input !== "object" || !("clone" in input)) return undefined;
  if (typeof input.clone !== "function") return undefined;
  const upper = method?.toUpperCase();
  if (upper === "GET" || upper === "HEAD") return undefined;
  try {
    return input.clone();
  } catch {
    return undefined;
  }
};

export const initNetworkMonitor = (options?: NetworkMonitorOptions) => {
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

    const requestBody = formatRequestBody(init?.body);
    const requestCopy = cloneRequestWithBody(input, init, method);

    addNetworkEntry({
      id,
      url,
      method: method || "default",
      status: "pending",
      startTime,
      requestHeaders,
      requestBody: truncateBody(requestBody ?? ""),
    });

    if (requestCopy) {
      requestCopy.text().then(
        (text) => {
          if (!text) return;
          // text() decodes bytes as UTF-8, so binary data comes back with these
          const binary = text.includes("\u0000") || text.includes("\uFFFD");
          updateNetworkEntry(id, {
            requestBody: binary ? BINARY_BODY_PLACEHOLDER : truncateBody(text),
          });
        },
        () => {},
      );
    }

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

      let responseBody = "";
      let responseCopy: Response | undefined;
      if (isStreamingResponse(response, mimeType)) {
        responseBody = STREAMING_BODY_PLACEHOLDER;
        tapStreamingBody(response, (body) => {
          if (!state.networksMap?.has(id)) return false;
          updateNetworkEntry(id, { responseBody: body });
          return true;
        });
      } else if (isTextMimeType(mimeType)) {
        // Copy before returning: the page may start reading the body right away
        try {
          responseCopy = response.clone();
        } catch (error) {
          responseBody = `[Unable to read response body] ${error}`;
        }
      }

      updateNetworkEntry(id, {
        status: "success",
        statusCode: response.status,
        statusText: response.statusText,
        endTime,
        duration: endTime - startTime,
        responseHeaders,
        responseBody,
      });

      if (responseCopy) {
        const signal = init?.signal ?? (input as Partial<Request>).signal;
        readResponseBody(responseCopy, signal).then((body) => {
          if (body) updateNetworkEntry(id, { responseBody: body });
        });
      }

      return response;
    } catch (error) {
      const endTime = Date.now();
      updateNetworkEntry(id, {
        status: "error",
        endTime,
        duration: endTime - startTime,
        error: error instanceof Error ? error.message : String(error),
      });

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

  console.log("[LynxConsole] Network monitoring initialized");
};
