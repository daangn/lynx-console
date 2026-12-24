import type { LogEntry, NetworkEntry, PerformanceEntryData } from "../types";
import { formatNetworkResponseBody } from "./formatBody";
import { getPreview, isExpandable, walkSearchRows } from "./inspectValue";
import { getLogSearchStrings } from "./matchesLogFilter";
import { getNetworkLogEntry, getPerformanceLogEntry } from "./networkLog";
import { parseConsoleArgs } from "./parseFormat";
import { getDetails } from "./performanceDetails";

const normalize = (query: string): string => query.trim().toLowerCase();

// Object arguments of a log with the key their tree uses
const objectArgs = (log: LogEntry): { key: string; value: object }[] => {
  const { segments, rest } = parseConsoleArgs(log.args);
  const args = [
    ...segments.map((seg, index) => ({
      key: `${log.id}-seg-${index.toString()}`,
      value: seg.type === "arg" ? seg.value : undefined,
    })),
    ...rest.map((value, index) => ({
      key: `${log.id}-rest-${index.toString()}`,
      value,
    })),
  ];
  return args.flatMap(({ key, value }) =>
    isExpandable(value) ? [{ key, value }] : [],
  );
};

// The logged objects are read as they are now on every search. Keeping a searchable
// copy of each would hold that memory for as long as the log lives
const matchesInsideObjects = (log: LogEntry, needle: string): boolean => {
  let found = false;
  for (const { value } of objectArgs(log)) {
    walkSearchRows(value, (row) => {
      found = row.text.includes(needle);
      return found;
    });
    if (found) break;
  }
  return found;
};

/** Tree key of the first row inside the log's objects that matches the search */
export const getFirstMatchPath = (
  log: LogEntry,
  query: string,
): string | undefined => {
  const needle = normalize(query);
  if (!needle || log.source) return undefined;
  let path: string | undefined;
  for (const { key, value } of objectArgs(log)) {
    walkSearchRows(value, (row) => {
      if (row.text.includes(needle)) path = key + row.path;
      return path !== undefined;
    });
    if (path !== undefined) break;
  }
  return path;
};

const NO_KEYS = new Set<string>();
const MAX_OPENED_MATCHES = 20;

/** Keys of the object rows to open so the values that match the search are on screen */
export const getSearchOpenKeys = (
  log: LogEntry,
  query: string,
): Set<string> => {
  const needle = normalize(query);
  if (!needle || log.source) return NO_KEYS;
  const keys = new Set<string>();
  let matches = 0;
  for (const { key, value } of objectArgs(log)) {
    walkSearchRows(value, (row) => {
      if (!row.text.includes(needle)) return false;
      for (const path of row.open) keys.add(key + path);
      matches++;
      return matches >= MAX_OPENED_MATCHES;
    });
    if (matches >= MAX_OPENED_MATCHES) break;
  }
  return keys.size > 0 ? keys : NO_KEYS;
};

// 네트워크 로그는 접힌 줄에 안 보이는 URL · 헤더 · 본문까지 검색 대상이에요.
// 응답이 나중에 채워지는 엔트리라 캐시하지 않아요
const networkStrings = (network: NetworkEntry): string[] => [
  network.url,
  network.method,
  network.statusCode === undefined ? "" : String(network.statusCode),
  network.statusText ?? "",
  ...Object.entries(network.requestHeaders ?? {}).flat(),
  network.requestBody ?? "",
  ...Object.entries(network.responseHeaders ?? {}).flat(),
  formatNetworkResponseBody(network),
  network.error ?? "",
];

const performanceStrings = (perf: PerformanceEntryData): string[] => [
  perf.name,
  perf.entryType,
  ...(perf.metrics ?? []).map((metric) => metric.name),
  ...getDetails(perf).map(([, value]) => value),
];

// Collapsed objects show their preview in the row, so what is visible there is searchable
const previewStrings = (log: LogEntry): string[] =>
  log.args.filter(isExpandable).map((arg) =>
    getPreview(arg)
      .map((segment) => segment.text)
      .join(""),
  );

// 통합 리스트의 검색이에요. 콘솔 텍스트에 더해 네트워크 · 성능 엔트리의 속살까지 훑어요
export const matchesSearchQuery = (log: LogEntry, query: string): boolean => {
  const needle = normalize(query);
  if (!needle) return true;

  const network = getNetworkLogEntry(log);
  const perf = getPerformanceLogEntry(log);
  const haystack = [
    ...getLogSearchStrings(log),
    ...(log.source ? [] : previewStrings(log)),
    ...(network ? networkStrings(network) : []),
    ...(perf ? performanceStrings(perf) : []),
  ];

  return (
    haystack.some((text) => text.toLowerCase().includes(needle)) ||
    // Values deep inside an object are searchable too, and the row opens down to them
    (!log.source && matchesInsideObjects(log, needle))
  );
};

/**
 * A filter for one search. It remembers its answer per log, so logs that arrive
 * during the search are the only ones looked at again.
 */
export const createSearchFilter = (
  query: string,
): ((log: LogEntry) => boolean) => {
  const answers = new WeakMap<LogEntry, boolean>();
  return (log) => {
    const known = answers.get(log);
    if (known !== undefined) return known;
    const answer = matchesSearchQuery(log, query);
    answers.set(log, answer);
    return answer;
  };
};
