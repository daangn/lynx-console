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

export function getStatusCodeColor(
  colors: ThemeColors,
  variant: "success" | "error" | "pending",
): string {
  switch (variant) {
    case "success":
      return colors.palette.green600;
    case "error":
      return colors.palette.red600;
    case "pending":
      return colors.fg.neutralSubtle;
  }
}

export function getStatusCodeVariant(
  status: string,
  statusCode?: number,
): "success" | "error" | "pending" {
  if (status === "pending") return "pending";
  if (status === "error") return "error";
  if (statusCode && statusCode >= 200 && statusCode < 300) return "success";
  return "error";
}

const isFailed = (network: NetworkEntry): boolean =>
  network.status === "error" || (network.statusCode ?? 0) >= 400;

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
