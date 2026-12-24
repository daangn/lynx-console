export type Theme = "light" | "dark";

const lightColors = {
  palette: {
    blue100: "#eff6ff",
    blue600: "#5e98fe",
    gray100: "#f7f8f9",
    gray400: "#dcdee3",
    green100: "#edfaf6",
    green600: "#10ab7d",
    purple100: "#f5f3fe",
    purple600: "#9f84fb",
    red100: "#fdf0f0",
    red600: "#fc6a66",
    red900: "#921708",
    staticWhite: "#ffffff",
    yellow100: "#fff7de",
    yellow600: "#c49725",
    yellow900: "#4f3e1f",
  },
  fg: {
    neutral: "#1a1c20",
    placeholder: "#b0b3ba",
    disabled: "#d1d3d8",
    neutralMuted: "#555d6d",
    neutralSubtle: "#868b94",
  },
  bg: {
    overlay: "#00000074",
    layerDefault: "#ffffff",
    layerFloating: "#ffffff",
    neutralWeak: "#f3f4f5",
  },
  stroke: {
    neutralSubtle: "#0000000c",
    neutralWeak: "#dcdee3",
  },
  // 검색 하이라이트(버터·살구). match=전체 매치, active=현재 선택된 매치
  highlight: {
    matchBg: "#fef3c7",
    matchText: "#92400e",
    activeBg: "#fcd34d",
    activeText: "#78350f",
  },
} as const;

const darkColors = {
  palette: {
    blue100: "#202742",
    blue600: "#1e82eb",
    gray100: "#16171b",
    gray400: "#393d46",
    green100: "#202926",
    green600: "#1b946d",
    purple100: "#28213b",
    purple600: "#8e6bee",
    red100: "#322323",
    red600: "#f73526",
    red900: "#f8c5c3",
    staticWhite: "#ffffff",
    yellow100: "#302819",
    yellow600: "#b6720d",
    yellow900: "#e5d49b",
  },
  fg: {
    neutral: "#f3f4f5",
    placeholder: "#868b94",
    disabled: "#5b606a",
    neutralMuted: "#dcdee3",
    neutralSubtle: "#b0b3ba",
  },
  bg: {
    overlay: "#00000074",
    layerDefault: "#16171b",
    layerFloating: "#1d2025",
    neutralWeak: "#2b2e35",
  },
  stroke: {
    neutralSubtle: "#ffffff0d",
    neutralWeak: "#393d46",
  },
  // 검색 하이라이트(버터·살구). match=전체 매치, active=현재 선택된 매치
  highlight: {
    matchBg: "#46401d",
    matchText: "#fde68a",
    activeBg: "#b7791f",
    activeText: "#fff7e0",
  },
} as const;

const colorMap = {
  light: lightColors,
  dark: darkColors,
} as const;

export const fontWeight = {
  regular: "400",
  medium: "500",
  bold: "700",
} as const;

export const textStyle = (
  color: string,
  weight: (typeof fontWeight)[keyof typeof fontWeight] = fontWeight.regular,
) => ({ color, fontWeight: weight });

export const duration = {
  d4: "200ms",
  d6: "300ms",
} as const;

export function getColors(theme: Theme) {
  return colorMap[theme];
}

export type ThemeColors = ReturnType<typeof getColors>;

// Light palette color -> the dark palette color in the same slot
let lightToDark: Record<string, string> | undefined;

// Only the colors used by the `%c` styles in utils/consoleStyle.ts are remapped. Remapping values that
// several tokens share, such as white, would change colors the app picked itself
const REMAPPED_TOKENS = [
  ["palette", "blue100"],
  ["palette", "blue600"],
  ["palette", "green100"],
  ["palette", "green600"],
  ["palette", "purple100"],
  ["palette", "purple600"],
  ["palette", "red100"],
  ["palette", "red600"],
  ["palette", "yellow100"],
  ["palette", "yellow600"],
  ["fg", "neutral"],
  ["fg", "neutralSubtle"],
  ["bg", "neutralWeak"],
] as const;

const buildLightToDark = (): Record<string, string> => {
  const map: Record<string, string> = {};
  for (const [group, key] of REMAPPED_TOKENS) {
    const light: Record<string, string> = lightColors[group];
    const dark: Record<string, string> = darkColors[group];
    const from = light[key];
    const to = dark[key];
    if (from !== undefined && to !== undefined) map[from] = to;
  }
  return map;
};

/**
 * `%c` styles are written with light palette values, so in dark theme they are swapped for the dark color in the same slot.
 * Colors outside the palette were chosen by the author and are left as they are.
 */
export function adaptStyleToTheme(
  style: Record<string, string> | undefined,
  colors: ThemeColors,
): Record<string, string> | undefined {
  if (!style || colors !== darkColors) return style;
  if (!lightToDark) lightToDark = buildLightToDark();
  const result: Record<string, string> = {};
  for (const key of Object.keys(style)) {
    const value = style[key] as string;
    result[key] = lightToDark[value.toLowerCase()] ?? value;
  }
  return result;
}

export function isDarkColors(colors: ThemeColors): boolean {
  return colors === darkColors;
}
