import { describe, expect, it } from "@rstest/core";
import { splitAtActiveLine } from "../src/utils/splitAtActiveLine";

describe("splitAtActiveLine", () => {
  const text = "a foo\nb\nfoo c foo\n\nd foo";

  it("cuts out the line holding the active match", () => {
    expect(splitAtActiveLine(text, "foo", 2)).toEqual({
      before: "a foo\nb",
      line: "foo c foo",
      after: "\nd foo",
      lineOccurrence: 1,
    });
  });

  it("leaves out before / after at the edges", () => {
    expect(splitAtActiveLine(text, "foo", 0)).toEqual({
      before: undefined,
      line: "a foo",
      after: "b\nfoo c foo\n\nd foo",
      lineOccurrence: 0,
    });
    expect(splitAtActiveLine(text, "foo", 3)).toEqual({
      before: "a foo\nb\nfoo c foo\n ",
      line: "d foo",
      after: undefined,
      lineOccurrence: 0,
    });
  });

  it("keeps a leading blank line", () => {
    expect(splitAtActiveLine("\nfoo", "foo", 0)?.before).toBe(" ");
  });

  it("returns null when there is nothing to cut", () => {
    expect(splitAtActiveLine(text, "foo", -1)).toBeNull();
    expect(splitAtActiveLine(text, "foo", 9)).toBeNull();
    expect(splitAtActiveLine("one line foo", "foo", 0)).toBeNull();
  });

  it("puts the pieces back together", () => {
    const korean = "한글 😀 줄\nline needle\n\n끝 needle";
    for (const occurrence of [0, 1]) {
      const split = splitAtActiveLine(korean, "needle", occurrence);
      const parts = [split?.before, split?.line, split?.after].filter(
        (part) => part !== undefined,
      );
      expect(parts.join("\n").replace("\n \n", "\n\n")).toBe(korean);
    }
  });
});
