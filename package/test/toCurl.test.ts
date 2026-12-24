import { describe, expect, it } from "@rstest/core";
import type { NetworkEntry } from "../src/types";
import { toCurl } from "../src/utils/toCurl";

const entry = (extra: Partial<NetworkEntry>): NetworkEntry => ({
  id: "n1",
  url: "https://example.com/items",
  method: "GET",
  status: "success",
  startTime: 0,
  ...extra,
});

describe("toCurl", () => {
  it("builds a bare GET", () => {
    expect(toCurl(entry({}))).toBe("curl -X GET 'https://example.com/items'");
  });

  it("adds headers and the body on their own lines", () => {
    expect(
      toCurl(
        entry({
          method: "post",
          requestHeaders: {
            "content-type": "application/json",
            authorization: "Bearer abc",
          },
          requestBody: '{"title":"carrot"}',
        }),
      ),
    ).toBe(
      [
        "curl -X POST 'https://example.com/items'",
        "-H 'content-type: application/json'",
        "-H 'authorization: Bearer abc'",
        `--data-raw '{"title":"carrot"}'`,
      ].join(" \\\n  "),
    );
  });

  it("escapes single quotes for the shell", () => {
    expect(
      toCurl(entry({ url: "https://example.com/?q=it's", requestBody: "a'b" })),
    ).toBe(
      [
        `curl -X GET 'https://example.com/?q=it'\\''s'`,
        `--data-raw 'a'\\''b'`,
      ].join(" \\\n  "),
    );
  });

  it("uses --head for HEAD", () => {
    expect(toCurl(entry({ method: "HEAD" }))).toBe(
      "curl --head 'https://example.com/items'",
    );
  });

  it("leaves out a body the monitor replaced with a note", () => {
    expect(toCurl(entry({ requestBody: "[binary body]" }))).toBe(
      "curl -X GET 'https://example.com/items'",
    );
    expect(toCurl(entry({ requestBody: "[object FormData]" }))).toBe(
      "curl -X GET 'https://example.com/items'",
    );
    expect(toCurl(entry({ requestBody: '[object Object] {"a":1}' }))).toBe(
      "curl -X GET 'https://example.com/items'",
    );
    expect(toCurl(entry({ requestBody: "[binary body: 8 bytes]" }))).toBe(
      "curl -X GET 'https://example.com/items'",
    );
    expect(
      toCurl(
        entry({
          requestBody:
            "aaa\n… [truncated: body exceeded the 200000-char limit, showing the first 200000 chars]",
        }),
      ),
    ).toBe("curl -X GET 'https://example.com/items'");
  });
});
