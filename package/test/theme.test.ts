import { describe, expect, it } from "@rstest/core";
import { adaptStyleToTheme, getColors } from "../src/styles/theme";

describe("adaptStyleToTheme", () => {
  const light = getColors("light");
  const dark = getColors("dark");

  it("swaps the light colors of `%c` styles for the dark ones", () => {
    expect(adaptStyleToTheme({ color: light.fg.default }, dark)).toEqual({
      color: dark.fg.default,
    });
    expect(
      adaptStyleToTheme(
        { color: light.fg.subtle, backgroundColor: light.bg.muted },
        dark,
      ),
    ).toEqual({ color: dark.fg.subtle, backgroundColor: dark.bg.muted });
  });

  it("leaves other colors and the light theme as they are", () => {
    expect(adaptStyleToTheme({ color: "#123456" }, dark)).toEqual({
      color: "#123456",
    });
    expect(adaptStyleToTheme({ color: light.fg.default }, light)).toEqual({
      color: light.fg.default,
    });
  });
});
