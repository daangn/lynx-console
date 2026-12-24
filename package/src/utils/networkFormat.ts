import type { NetworkTab } from "../hooks/useNetworkSearch";
import type { ThemeColors } from "../styles/theme";
import type { NetworkEntry } from "../types";
import { formatDateTime } from "./formatTime";

export const TABS: { tab: NetworkTab; label: string }[] = [
  { tab: "response", label: "Response" },
  { tab: "request", label: "Request" },
  { tab: "general", label: "Overview" },
];

export function getMethodColor(colors: ThemeColors, method: string): string {
  switch (method) {
    case "GET":
      return colors.palette.blue600;
    case "POST":
      return colors.palette.green600;
    case "PUT":
      return colors.palette.yellow600;
    case "PATCH":
      return colors.palette.purple600;
    case "DELETE":
      return colors.palette.red600;
    default:
      return colors.fg.neutral;
  }
}

export const isFailed = (network: NetworkEntry): boolean =>
  network.status === "error" || (network.statusCode ?? 0) >= 400;

// Only failures get a color, so they stand out
export function getStatusCodeColor(
  colors: ThemeColors,
  network: NetworkEntry,
): string {
  return isFailed(network) ? colors.palette.red600 : colors.fg.neutralSubtle;
}

const SLOW_DURATION = 1000;

export const isSlow = (network: NetworkEntry): boolean =>
  (network.duration ?? 0) >= SLOW_DURATION;

export function getItemBg(
  colors: ThemeColors,
  network: NetworkEntry,
): string | undefined {
  return isFailed(network) ? colors.palette.red100 : undefined;
}

export function getPathColor(
  colors: ThemeColors,
  network: NetworkEntry,
): string {
  return isFailed(network) ? colors.palette.red900 : colors.fg.neutral;
}

export function getStatusText(network: NetworkEntry): string {
  if (network.status === "pending") return "…";
  return network.statusCode ? String(network.statusCode) : "ERR";
}

export function formatDuration(duration?: number): string {
  if (!duration) return "-";
  if (duration < 1000) return `${duration}ms`;
  return `${(duration / 1000).toFixed(2)}s`;
}

const SHORT_PATH_LENGTH = 18;

/** End of the path, which tells requests to the same API apart */
export function getShortPath(url: string): string {
  const [path = "", ...query] = extractPath(url).split("?");
  const segments = path.split("/").filter(Boolean);
  let short = "";
  while (segments.length > 0) {
    const next = `/${segments[segments.length - 1]}${short}`;
    if (short && next.length > SHORT_PATH_LENGTH) break;
    short = next;
    segments.pop();
  }
  const search = query.length > 0 ? `?${query.join("?")}` : "";
  return `${segments.length > 0 ? "…" : ""}${short || "/"}${search}`;
}

/** Path and query without the origin. The full URL shows in the opened detail */
export function extractPath(url: string): string {
  return url.match(/^https?:\/\/[^/]+(\/.*)$/)?.[1] ?? url;
}

export function getGeneralInfo(
  network: NetworkEntry,
): { key: string; value: string }[] {
  return [
    { key: "Method", value: network.method },
    network.statusCode
      ? {
          key: "Status",
          value: [network.statusCode, network.statusText]
            .filter(Boolean)
            .join(" "),
        }
      : null,
    { key: "Started", value: formatDateTime(network.startTime) },
    network.endTime
      ? { key: "Finished", value: formatDateTime(network.endTime) }
      : null,
    network.duration
      ? { key: "Duration", value: formatDuration(network.duration) }
      : null,
  ].filter((item) => item !== null);
}
