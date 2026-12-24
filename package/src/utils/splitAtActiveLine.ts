import { matchIndices } from "../components/HighlightText";

export interface ActiveLineSplit {
  // Lines above the active one, without the newline that ended them
  before: string | undefined;
  line: string;
  after: string | undefined;
  // Occurrence index of the active match inside `line`
  lineOccurrence: number;
}

/**
 * Cuts `text` around the line holding the active match, so that line can be
 * its own <text> and be measured like any other node.
 *
 * Measuring a character range inside one big <text> (getTextBoundingRect)
 * isn't an option: Android counts the index in a different unit once the text
 * has non-ASCII characters, and web doesn't have the method.
 */
export function splitAtActiveLine(
  text: string,
  query: string,
  activeOccurrence: number,
): ActiveLineSplit | null {
  if (activeOccurrence < 0 || query.includes("\n")) return null;
  const indices = matchIndices(text, query);
  const start = indices[activeOccurrence];
  if (start === undefined) return null;

  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const newline = text.indexOf("\n", start);
  const lineEnd = newline === -1 ? text.length : newline;
  if (lineStart === 0 && lineEnd === text.length) return null;

  let before: string | undefined;
  if (lineStart > 0) {
    before = text.slice(0, lineStart - 1);
    // A <text> that is empty or ends in a newline can drop its last blank row
    if (before === "" || before.endsWith("\n")) before += " ";
  }
  const after = lineEnd < text.length ? text.slice(lineEnd + 1) : undefined;

  return {
    before,
    line: text.slice(lineStart, lineEnd),
    after: after || undefined,
    lineOccurrence: indices.filter((i) => i >= lineStart && i < start).length,
  };
}
