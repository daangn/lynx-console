export const MAX_LOG_ENTRIES = 500;
export const MAX_NETWORK_ENTRIES = 200;
export const MAX_PERFORMANCE_ENTRIES = 200;

export const MAX_BODY_LENGTH = 200_000;
export const MAX_TOTAL_BODY_LENGTH = 2_000_000;

export const normalizeLimit = (
  value: number | undefined,
  fallback: number,
): number =>
  value !== undefined && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : fallback;

// A function declaration, not a generic arrow: the ReactLynx test loader parses .ts as TSX
export function pushCapped<T>(list: T[], entry: T, max: number): T[] {
  list.push(entry);
  return list.length > max ? list.splice(0, list.length - max) : [];
}

export const truncateBody = (body: string): string =>
  body.length > MAX_BODY_LENGTH
    ? `${body.slice(0, MAX_BODY_LENGTH)}\n… [truncated: body exceeded the ${MAX_BODY_LENGTH}-char limit, showing the first ${MAX_BODY_LENGTH} chars]`
    : body;
