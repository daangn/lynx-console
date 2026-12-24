import type { PerformanceEntryData } from "../types";

/** Where a timing comes from. The timeline gives each source its own color */
export type TimingSource = "engine" | "background" | "framework" | "platform";

export interface TimelineRow {
  key: string;
  label: string;
  /** `gap` is time that no stage in the entry covers */
  source: TimingSource | "gap";
  start: number;
  /** Equal to `start` for a single moment, such as `paintEnd` */
  end: number;
  /** Only one end was recorded, so the row is a moment without a duration */
  moment: boolean;
}

export interface Timeline {
  start: number;
  end: number;
  rows: TimelineRow[];
}

export interface EntryMetric {
  key: string;
  label: string;
  duration: number;
  /** Name of the timing it counts from */
  from?: string | undefined;
}

type Fields = Record<string, unknown>;

const LABELS: Record<string, string> = {
  openTime: "Page open",
  containerInit: "Container init",
  prepareTemplate: "Prepare bundle",
  createLynx: "Create LynxView",
  loadCore: "Background runtime",
  pipeline: "Pipeline",
  loadBundle: "Load bundle",
  reloadBundle: "Reload bundle",
  ffi: "FFI",
  parse: "Parse bundle",
  verifyTasm: "Verify bundle",
  loadBackground: "Background script",
  reloadBackground: "Background script",
  mtsRender: "Main thread render",
  resolve: "Resolve styles",
  paintingUiOperationExecute: "Paint UI ops",
  layoutUiOperationExecute: "Layout UI ops",
  paintEnd: "Paint end",
  vmExecute: "VM execute",
  diffVdom: "Diff",
  create_vdom: "Create VDOM",
  list_full_fill_render_children_end: "List filled",
  require: "Download",
  fcp: "FCP",
  lynxFcp: "Lynx FCP",
  totalFcp: "Total FCP",
  fsp: "FSP",
  lynxFsp: "Lynx FSP",
  totalFsp: "Total FSP",
  actualFmp: "FMP",
  lynxActualFmp: "Lynx FMP",
  totalActualFmp: "Total FMP",
  tti: "TTI",
  lynxTti: "Lynx TTI",
  totalTti: "Total TTI",
};

// Metrics are listed from the widest range to the narrowest
const METRIC_ORDER = [
  "totalFcp",
  "fcp",
  "lynxFcp",
  "totalActualFmp",
  "actualFmp",
  "lynxActualFmp",
  "totalFsp",
  "fsp",
  "lynxFsp",
  "totalTti",
  "tti",
  "lynxTti",
];

const BACKGROUND_STAGES = ["loadCore", "loadBackground", "reloadBackground"];
// These wrap other stages, so they do not count as covering a gap
const WRAPPER_STAGES = ["pipeline", "loadBundle", "reloadBundle"];
// Recorded once per view. A reload entry repeats the values of the first load
const VIEW_STAGES = ["createLynx", "loadCore"];

const FRAMEWORK_KEYS = ["frameworkRenderingTiming", "frameworkPipelineTiming"];
const PLATFORM_KEY = "hostPlatformTiming";

// Unix time in ms. Unrecorded timings are 0 or missing
const MIN_TIMESTAMP = 1e12;
const MIN_GAP_MS = 1;
const MIN_GAP_RATIO = 0.05;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getFields = (value: unknown): Fields => (isFields(value) ? value : {});

const isTimestamp = (value: unknown): value is number =>
  typeof value === "number" && value > MIN_TIMESTAMP;

/** `list_render_children` and `listRenderChildren` both read as `List render children` */
const humanize = (key: string): string => {
  const words = key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const getLabel = (key: string): string => LABELS[key] ?? humanize(key);

/**
 * Pairs every `…Start` with its `…End`. Names are not fixed in advance, because
 * the engine and the framework send more timings than the types list.
 */
const readTimings = (
  fields: Fields,
  source: TimingSource,
  labelPrefix = "",
): TimelineRow[] => {
  const starts = new Map<string, [string, number]>();
  const rows: TimelineRow[] = [];
  const addRow = (
    name: string,
    label: string,
    [startName, start]: [string, number],
    [endName, end]: [string, number] = [startName, start],
  ) => {
    rows.push({
      key: `${source}:${name}`,
      label: labelPrefix ? `${labelPrefix} ${label.toLowerCase()}` : label,
      source:
        source === "engine" && BACKGROUND_STAGES.includes(name)
          ? "background"
          : source,
      start,
      end,
      moment: startName === endName,
    });
  };

  for (const [key, value] of Object.entries(fields)) {
    const name = /^(.+?)_?[sS]tart$/.exec(key)?.[1];
    if (name && isTimestamp(value)) starts.set(name, [key, value]);
  }
  for (const [key, value] of Object.entries(fields)) {
    if (!isTimestamp(value) || /[sS]tart$/.test(key)) continue;
    const name = /^(.+?)_?[eE]nd$/.exec(key)?.[1];
    const start = name === undefined ? undefined : starts.get(name);
    if (name !== undefined && start !== undefined && start[1] <= value) {
      starts.delete(name);
      addRow(name, getLabel(name), start, [key, value]);
    } else {
      addRow(key, getLabel(key), [key, value]);
    }
  }
  starts.forEach((start, name) => {
    addRow(`${name}Start`, `${getLabel(name)} start`, start);
  });
  return rows;
};

// A reload keeps the timings of the first load, which would stretch the timeline
// over everything the user did in between
const dropFirstLoad = (fields: Fields): Fields => {
  if (!isTimestamp(fields.reloadBundleStart)) return fields;
  const viewReady = isTimestamp(fields.createLynxEnd)
    ? fields.createLynxEnd
    : 0;
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([key, value]) =>
        !isTimestamp(value) ||
        (value > viewReady &&
          !VIEW_STAGES.some((stage) => key.startsWith(stage))),
    ),
  );
};

const findGaps = (
  rows: TimelineRow[],
  start: number,
  end: number,
): TimelineRow[] => {
  const minGap = Math.max(MIN_GAP_MS, (end - start) * MIN_GAP_RATIO);
  const stages = rows.filter(
    (row) =>
      !row.moment &&
      !WRAPPER_STAGES.some((name) => row.key.endsWith(`:${name}`)),
  );
  // Without a stage to compare with, everything would be a gap
  if (stages.length === 0) return [];
  const gaps: TimelineRow[] = [];
  let covered = start;
  const closeGap = (until: number) => {
    if (until - covered >= minGap) {
      gaps.push({
        key: `gap:${gaps.length.toString()}`,
        label: "Not measured",
        source: "gap",
        start: covered,
        end: until,
        moment: false,
      });
    }
  };
  for (const stage of stages.sort((a, b) => a.start - b.start)) {
    closeGap(stage.start);
    covered = Math.max(covered, stage.end);
  }
  closeGap(end);
  return gaps;
};

export const getMetrics = (entry: PerformanceEntryData): EntryMetric[] => {
  const rank = (key: string) => {
    const index = METRIC_ORDER.indexOf(key);
    return index === -1 ? METRIC_ORDER.length : index;
  };
  return Object.entries(getFields(entry.rawEntry))
    .flatMap(([key, value]) => {
      if (!isFields(value) || typeof value.duration !== "number") return [];
      const { duration, startTimestampName } = value;
      return [
        {
          key,
          label: getLabel(key),
          duration,
          from:
            typeof startTimestampName === "string"
              ? startTimestampName
              : undefined,
        },
      ];
    })
    .sort((a, b) => rank(a.key) - rank(b.key));
};

// Metric entries carry no stages, so their timeline is the range of each metric
const readMetricRanges = (fields: Fields): TimelineRow[] =>
  Object.entries(fields).flatMap(([key, value]) => {
    if (!isFields(value)) return [];
    const { startTimestamp, endTimestamp } = value;
    if (!isTimestamp(startTimestamp) || !isTimestamp(endTimestamp)) return [];
    return [
      {
        key: `metric:${key}`,
        label: getLabel(key),
        source: "engine" as const,
        start: startTimestamp,
        end: endTimestamp,
        moment: false,
      },
    ];
  });

const getPlatformName = (fields: Fields): string => {
  const type = getFields(fields[PLATFORM_KEY]).hostPlatformType;
  return typeof type === "string" && type ? type : "Platform";
};

export const getTimeline = (entry: PerformanceEntryData): Timeline | null => {
  const raw = getFields(entry.rawEntry);
  const fields = dropFirstLoad(raw);
  const measured = [
    ...readTimings(fields, "engine"),
    ...FRAMEWORK_KEYS.flatMap((key) =>
      readTimings(getFields(fields[key]), "framework"),
    ),
    ...readTimings(
      getFields(fields[PLATFORM_KEY]),
      "platform",
      getPlatformName(fields),
    ),
  ];
  const rows = measured.length > 0 ? measured : readMetricRanges(fields);
  if (rows.length === 0) return null;

  const start = Math.min(...rows.map((row) => row.start));
  const end = Math.max(...rows.map((row) => row.end));
  return {
    start,
    end,
    // Earlier first. When two start together, the longer one wraps the other
    rows: [...rows, ...findGaps(measured, start, end)].sort(
      (a, b) => a.start - b.start || b.end - a.end,
    ),
  };
};

const HIDDEN_DETAILS = ["entryType", "name", "typeResolved"];

const formatSize = (bytes: number): string =>
  bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

/** Values that are neither a timing nor a metric, such as a bundle's URL and size */
export const getDetails = (entry: PerformanceEntryData): [string, string][] => {
  const raw = getFields(entry.rawEntry);
  const sources = [
    raw,
    ...FRAMEWORK_KEYS.map((key) => getFields(raw[key])),
    getFields(raw[PLATFORM_KEY]),
  ];
  return sources.flatMap((fields) =>
    Object.entries(fields).flatMap(([key, value]): [string, string][] => {
      if (HIDDEN_DETAILS.includes(key) || isTimestamp(value)) return [];
      if (typeof value === "string") return value ? [[key, value]] : [];
      if (typeof value === "boolean") return [[key, String(value)]];
      if (typeof value !== "number") return [];
      if (key === "size" || key === "sizeBytes") {
        return [[key, formatSize(value)]];
      }
      // A timing of 0 was not recorded
      return /([sS]tart|[eE]nd|Time)$/.test(key) ? [] : [[key, String(value)]];
    }),
  );
};

export const formatMs = (ms: number): string => {
  const abs = Math.abs(ms);
  if (abs >= 10000) return `${(ms / 1000).toFixed(1)}s`;
  if (abs >= 100) return `${Math.round(ms)}ms`;
  return `${Number(ms.toFixed(1))}ms`;
};

/** What this entry is about: the URL of a lazy bundle, or the timing flag of an update */
export const getSubject = (entry: PerformanceEntryData): string => {
  const { componentUrl, identifier } = getFields(entry.rawEntry);
  const subject = componentUrl || identifier;
  return typeof subject === "string" ? subject : "";
};

export const isFailedEntry = (entry: PerformanceEntryData): boolean =>
  getFields(entry.rawEntry).loadSuccess === false;

/**
 * Length of the timeline without building it. Every row of the list needs this,
 * and pairing the timings is the slow part.
 */
const getDuration = (entry: PerformanceEntryData): number => {
  const fields = dropFirstLoad(getFields(entry.rawEntry));
  let start = Number.POSITIVE_INFINITY;
  let end = 0;
  const include = (value: unknown) => {
    if (!isTimestamp(value)) return;
    if (value < start) start = value;
    if (value > end) end = value;
  };
  Object.values(fields).forEach(include);
  for (const key of [...FRAMEWORK_KEYS, PLATFORM_KEY]) {
    Object.values(getFields(fields[key])).forEach(include);
  }
  return end > start ? end - start : 0;
};

/** Text at the end of the row: `FCP 93ms`, or the whole duration when there is no metric */
export const getSummary = (entry: PerformanceEntryData): string => {
  if (isFailedEntry(entry)) return "Failed";
  const metric = getMetrics(entry)[0];
  if (metric) {
    return `${metric.label.split(" ").pop() ?? ""} ${formatMs(metric.duration)}`;
  }
  const duration = getDuration(entry);
  return duration > 0 ? formatMs(duration) : "";
};

const TICK_STEPS = [1, 2, 2.5, 5, 10];
const MAX_TICK_INTERVALS = 4;

/** Round times to mark along the timeline, such as 0, 25, 50 and 75 */
export const getTicks = (total: number): number[] => {
  if (!(total > 0)) return [0];
  const smallest = total / MAX_TICK_INTERVALS;
  const unit = 10 ** Math.floor(Math.log10(smallest));
  const step =
    (TICK_STEPS.find((value) => value * unit >= smallest) ?? 10) * unit;
  const count = Math.floor(total / step) + 1;
  return Array.from({ length: count }, (_, index) => index * step);
};

export const formatTick = (ms: number): string => {
  if (ms === 0) return "0";
  return ms >= 1000
    ? `${Number((ms / 1000).toFixed(2))}s`
    : `${Number(ms.toFixed(2))}ms`;
};
