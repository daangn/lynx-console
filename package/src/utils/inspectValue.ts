export type ValueTone = "key" | "number" | "muted" | "default";

export interface ValueSegment {
  text: string;
  tone: ValueTone;
}

export interface ValueChild {
  // Unique among its siblings, used to track the expanded state
  id: string;
  label?: string;
  value: unknown;
  // Shown as is, without quotes (such as an error stack)
  raw?: boolean;
}

// Opening a huge array must not create thousands of rows at once
export const PAGE_SIZE = 50;
// A leaf longer than this is cut until it is opened
export const LONG_TEXT = 300;

const PREVIEW_ITEMS = 5;
const PREVIEW_STRING_LENGTH = 24;

const PRIMITIVE_CONTAINERS = [Date, RegExp];

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

export const isExpandable = (value: unknown): value is object =>
  isObject(value) &&
  !PRIMITIVE_CONTAINERS.some((ctor) => value instanceof ctor);

const getConstructorName = (value: object): string => {
  try {
    const name = value.constructor?.name;
    return typeof name === "string" && name ? name : "Object";
  } catch {
    return "Object";
  }
};

// A getter can throw, and one bad property must not break the whole row
const readProperty = (target: object, key: string): unknown => {
  try {
    return (target as Record<string, unknown>)[key];
  } catch (error) {
    return `[Threw: ${String(error)}]`;
  }
};

// Typed arrays are read by index too, since listing the keys of a large buffer is slow
const isIndexed = (value: object): value is ArrayLike<unknown> =>
  Array.isArray(value) ||
  (ArrayBuffer.isView(value) && !(value instanceof DataView));

export const getTypeLabel = (value: object): string => {
  if (isIndexed(value)) return `${getConstructorName(value)}(${value.length})`;
  if (value instanceof Map) return `Map(${value.size})`;
  if (value instanceof Set) return `Set(${value.size})`;
  return getConstructorName(value);
};

// Text of a value that has nothing to expand
export const formatLeaf = (value: unknown): ValueSegment => {
  if (value === null || value === undefined) {
    return { text: String(value), tone: "muted" };
  }
  switch (typeof value) {
    case "string":
      return { text: `'${value}'`, tone: "default" };
    case "number":
    case "boolean":
      return { text: String(value), tone: "number" };
    case "bigint":
      return { text: `${String(value)}n`, tone: "number" };
    case "function": {
      // Main-thread functions arrive as placeholders that print themselves as `ƒ name()`
      const text = String(value);
      return {
        text: text.startsWith("ƒ") ? text : `ƒ ${value.name}()`,
        tone: "muted",
      };
    }
    case "symbol":
      return { text: String(value), tone: "default" };
  }
  if (value instanceof Date) {
    const time = value.getTime();
    return {
      text: Number.isNaN(time) ? "Invalid Date" : value.toISOString(),
      tone: "default",
    };
  }
  return { text: String(value), tone: "default" };
};

const shorten = (text: string): string =>
  text.length > PREVIEW_STRING_LENGTH
    ? `${text.slice(0, PREVIEW_STRING_LENGTH)}…`
    : text;

// Nested containers are not opened in a preview, so circular references are safe
const previewItem = (value: unknown): ValueSegment => {
  if (typeof value === "string") return formatLeaf(shorten(value));
  if (!isExpandable(value)) return formatLeaf(value);
  const label = getTypeLabel(value);
  return { text: label === "Object" ? "{…}" : label, tone: "muted" };
};

// Reads only the first items, so a huge Map or Set stays cheap
function takeFirst<T>(iterator: Iterator<T>, count: number): T[] {
  const items: T[] = [];
  while (items.length < count) {
    const next = iterator.next();
    if (next.done) break;
    items.push(next.value);
  }
  return items;
}

// One-line summary of a collapsed container, such as `{user: 'alice', id: 1}`
export const getPreview = (value: object): ValueSegment[] => {
  if (value instanceof Error) {
    return [
      {
        text: `${getConstructorName(value)}: ${value.message}`,
        tone: "default",
      },
    ];
  }

  const label = getTypeLabel(value);
  const isList = isIndexed(value) || value instanceof Set;
  const segments: ValueSegment[] = [];
  if (label !== "Object") segments.push({ text: `${label} `, tone: "muted" });
  segments.push({ text: isList ? "[" : "{", tone: "default" });

  let total: number;
  const push = (index: number, added: ValueSegment[]) => {
    if (index > 0) segments.push({ text: ", ", tone: "default" });
    segments.push(...added);
  };

  if (isIndexed(value) || value instanceof Set) {
    total = isIndexed(value) ? value.length : value.size;
    // Reading by index also turns the holes of a sparse array into undefined
    const items: unknown[] = isIndexed(value)
      ? Array.from(
          { length: Math.min(total, PREVIEW_ITEMS) },
          (_, index) => value[index],
        )
      : takeFirst(value.values(), PREVIEW_ITEMS);
    items.forEach((item, index) => {
      push(index, [previewItem(item)]);
    });
  } else if (value instanceof Map) {
    total = value.size;
    takeFirst(value.entries(), PREVIEW_ITEMS).forEach(([key, item], index) => {
      push(index, [
        { ...previewItem(key), tone: "key" },
        { text: " → ", tone: "muted" },
        previewItem(item),
      ]);
    });
  } else {
    const keys = Object.keys(value);
    total = keys.length;
    keys.slice(0, PREVIEW_ITEMS).forEach((key, index) => {
      push(index, [
        { text: shorten(key), tone: "key" },
        { text: ": ", tone: "default" },
        previewItem(readProperty(value, key)),
      ]);
    });
  }

  if (total > PREVIEW_ITEMS) segments.push({ text: ", …", tone: "muted" });
  segments.push({ text: isList ? "]" : "}", tone: "default" });
  return segments;
};

/** Header of an opened container. An error keeps its message, since the stack does not carry it on every engine */
export const getOpenedLabel = (
  value: object,
  tone: ValueTone,
): ValueSegment[] =>
  value instanceof Error
    ? getPreview(value)
    : [{ text: getTypeLabel(value), tone }];

export const getChildCount = (value: object): number => {
  if (isIndexed(value)) return value.length;
  if (value instanceof Map || value instanceof Set) return value.size;
  return getChildren(value).length;
};

/** Direct children of a container, up to `limit`. Deeper levels are read only when they are opened. */
export const getChildren = (
  value: object,
  limit = Number.POSITIVE_INFINITY,
): ValueChild[] => {
  const children: ValueChild[] = [];

  if (isIndexed(value)) {
    const length = Math.min(value.length, limit);
    for (let index = 0; index < length; index++) {
      children.push({
        id: String(index),
        label: String(index),
        value: value[index],
      });
    }
    return children;
  }

  if (value instanceof Map) {
    return Array.from(value.entries())
      .slice(0, limit)
      .map(([key, item], index) => ({
        id: String(index),
        label: isExpandable(key)
          ? getTypeLabel(key)
          : typeof key === "string"
            ? key
            : formatLeaf(key).text,
        value: item,
      }));
  }

  if (value instanceof Set) {
    return Array.from(value)
      .slice(0, limit)
      .map((item, index) => ({ id: String(index), value: item }));
  }

  const keys = Object.keys(value);
  if (value instanceof Error) {
    if (value.stack && !keys.includes("stack")) {
      children.push({ id: "stack", value: value.stack, raw: true });
    }
    const cause = readProperty(value, "cause");
    if (cause !== undefined && !keys.includes("cause")) {
      children.push({ id: "cause", label: "cause", value: cause });
    }
  }
  for (const key of keys) {
    if (children.length >= limit) break;
    // The prefix keeps own keys apart from the ids above
    children.push({
      id: `.${key}`,
      label: key,
      value: readProperty(value, key),
    });
  }
  return children;
};

export interface SearchRow {
  // Lowercased label and text of one row of the tree
  text: string;
  // Tree key of the row, relative to the root
  path: string;
  // Tree keys that have to be open for the row to show, relative to the root.
  // Reused while walking, so copy it to keep it
  open: string[];
}

const MAX_SEARCH_ROWS = 5000;
const MAX_SEARCH_DEPTH = 20;

/**
 * Visits every row an opened tree could show, until `visit` returns true.
 * Nothing is kept afterwards. Bounded, so a huge or circular value stays cheap.
 */
export const walkSearchRows = (
  root: object,
  visit: (row: SearchRow) => boolean,
): void => {
  let count = 0;
  const seen = new Set<object>([root]);
  const open = [""];

  const walk = (value: object, path: string, depth: number): boolean => {
    const children = getChildren(value, MAX_SEARCH_ROWS - count);
    for (let position = 0; position < children.length; position++) {
      if (count >= MAX_SEARCH_ROWS) return false;
      count++;
      const child = children[position] as ValueChild;
      const childPath = `${path}/${child.id}`;
      const base = open.length;
      // Rows past the first page sit behind "Show more"
      for (let page = PAGE_SIZE; page <= position; page += PAGE_SIZE) {
        open.push(`${path}#${page}`);
      }
      const nested = isExpandable(child.value) ? child.value : undefined;
      const leaf = nested
        ? ""
        : child.raw
          ? String(child.value)
          : formatLeaf(child.value).text;
      // A long leaf is cut until it is opened
      if (leaf.length > LONG_TEXT) open.push(childPath);
      const text = `${child.label ?? ""}\n${leaf}`.toLowerCase();
      if (visit({ text, path: childPath, open })) return true;
      if (nested && depth < MAX_SEARCH_DEPTH && !seen.has(nested)) {
        seen.add(nested);
        open.push(childPath);
        if (walk(nested, childPath, depth + 1)) return true;
      }
      open.length = base;
    }
    return false;
  };

  walk(root, "", 0);
};
