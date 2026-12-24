import type { NetworkEntry } from "../types";

/** The chart covers the requests around the first screen only */
export const WATERFALL_WINDOW = 3000;

// A request that starts within this time after another one ends counts as waiting for it
const CHAIN_GAP = 100;

export interface WaterfallRow {
  network: NetworkEntry;
  /** Milliseconds from the start of the scale */
  start: number;
  end: number;
  /** One of the back-to-back requests that led to the last response */
  chained: boolean;
  /** The response came after the window, so the bar is cut at its end */
  cut: boolean;
}

export interface NetworkWaterfall {
  /** Length of the time scale (ms) */
  total: number;
  rows: WaterfallRow[];
}

/** Walks back from the request that ended last, through the ones it waited for */
const findChain = (networks: NetworkEntry[]): Set<string> => {
  const chain = new Set<string>();
  let current: NetworkEntry | undefined;
  for (const network of networks) {
    if (network.endTime === undefined) continue;
    if (network.endTime >= (current?.endTime ?? 0)) current = network;
  }
  while (current) {
    chain.add(current.id);
    const { startTime } = current;
    let previous: NetworkEntry | undefined;
    for (const network of networks) {
      const { id, endTime } = network;
      if (chain.has(id) || endTime === undefined) continue;
      if (endTime > startTime || startTime - endTime > CHAIN_GAP) continue;
      if (endTime > (previous?.endTime ?? 0)) previous = network;
    }
    current = previous;
  }
  // A request on its own waited for nothing
  return chain.size > 1 ? chain : new Set();
};

/** Rows for the requests called within the window that opens at `origin` */
export const getNetworkWaterfall = (
  networks: NetworkEntry[],
  origin: number | undefined,
): NetworkWaterfall => {
  if (origin === undefined) return { total: 0, rows: [] };

  const early = networks.filter(
    ({ startTime }) =>
      startTime >= origin && startTime - origin <= WATERFALL_WINDOW,
  );
  let total = 0;
  for (const { startTime, endTime } of early) {
    total = Math.max(total, (endTime ?? startTime) - origin);
  }
  total = Math.min(total, WATERFALL_WINDOW);
  // Nothing has a length yet, such as while the first request is pending
  if (total <= 0) return { total: 0, rows: [] };

  const chain = findChain(early);
  const rows = early.map((network) => {
    // A pending request runs up to the end of the scale
    const end =
      network.endTime === undefined ? total : network.endTime - origin;
    return {
      network,
      start: network.startTime - origin,
      end: Math.min(end, total),
      chained: chain.has(network.id),
      cut: end > total,
    };
  });
  return { total, rows };
};
