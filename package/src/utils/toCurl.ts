import type { NetworkEntry } from "../types";

const quote = (value: string): string => `'${value.replace(/'/g, "'\\''")}'`;

// Bodies the monitor replaced with a note can't be replayed
const isPlaceholderBody = (body: string): boolean =>
  body.startsWith("[binary body") ||
  body.startsWith("[object ") ||
  body.includes("\n… [truncated: ");

export const toCurl = (network: NetworkEntry): string => {
  const method = network.method.toUpperCase();
  // -X HEAD makes curl wait for a body that never comes
  const flag = method === "HEAD" ? "--head" : `-X ${method}`;
  const parts = [`curl ${flag} ${quote(network.url)}`];

  for (const [key, value] of Object.entries(network.requestHeaders ?? {})) {
    parts.push(`-H ${quote(`${key}: ${value}`)}`);
  }

  const body = network.requestBody;
  if (body && !isPlaceholderBody(body)) {
    parts.push(`--data-raw ${quote(body)}`);
  }

  return parts.join(" \\\n  ");
};
