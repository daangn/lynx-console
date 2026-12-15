import type { NetworkEntry } from "../types";

const prettyJson = (text: string): string => {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

const isJsonContentType = (headers?: Record<string, string>): boolean => {
  for (const [key, value] of Object.entries(headers ?? {})) {
    if (key.toLowerCase() !== "content-type") continue;
    const mimeType = value.split(";")[0]?.trim().toLowerCase();
    return mimeType === "application/json" || !!mimeType?.endsWith("+json");
  }
  return false;
};

export const formatResponseBody = (
  body: string | undefined,
  headers: Record<string, string> | undefined,
): string => {
  if (!body) return "";
  return isJsonContentType(headers) ? prettyJson(body) : body;
};

const formattedByEntry = new WeakMap<NetworkEntry, string>();

export const formatNetworkResponseBody = (network: NetworkEntry): string => {
  const cached = formattedByEntry.get(network);
  if (cached !== undefined) return cached;
  const formatted = formatResponseBody(
    network.responseBody,
    network.responseHeaders,
  );
  formattedByEntry.set(network, formatted);
  return formatted;
};
