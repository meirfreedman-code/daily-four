import { useColorScheme } from "react-native";
import { useSettings } from "./settings";

const light = {
  bg: "#FAF8F3",
  card: "#FFFFFF",
  ink: "#1B1B1B",
  muted: "#5F5A52",
  rule: "#DDD7CC",
  accent: "#1F3A5F",
  accentInk: "#FFFFFF",
  chip: "#EFEAE0",
  warn: "#8A5A00",
  warnBg: "#FBF1DC",
  danger: "#A3261C",
};
const dark: typeof light = {
  bg: "#121212",
  card: "#1C1C1C",
  ink: "#EDEBE6",
  muted: "#A59F95",
  rule: "#333029",
  accent: "#9DB7DA",
  accentInk: "#0E1A2B",
  chip: "#2A2722",
  warn: "#E8C27A",
  warnBg: "#2E2617",
  danger: "#F08A80",
};

export type Palette = typeof light;

export const fonts = {
  headline: "FrankRuhlLibre_700Bold",
  headlineRegular: "FrankRuhlLibre_500Medium",
  body: "Assistant_400Regular",
  bodyBold: "Assistant_700Bold",
  bodySemi: "Assistant_600SemiBold",
};

export function useTheme() {
  const system = useColorScheme();
  const s = useSettings();
  const isDark = s.themeMode === "system" ? system === "dark" : s.themeMode === "dark";
  const c = isDark ? dark : light;
  /** גודל גופן לפי הגדרת המשתמש */
  const fs = (n: number) => Math.round(n * s.textScale);
  return { c, isDark, fs, scale: s.textScale };
}

import { Platform } from "react-native";
/** צד ה"התחלה" (ימין בעברית). ב-native מעבירים start (ש-RN הופך ב-RTL); בדפדפן ימין מפורש */
export const startSide = Platform.OS === "web" ? ({ border: "borderRightWidth", pad: "paddingRight" } as const) : ({ border: "borderStartWidth", pad: "paddingStart" } as const);
