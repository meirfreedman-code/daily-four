import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";
import { fonts, useTheme } from "@/lib/theme";

/** טקסט בעברית: מיושר לימין, עם גודל לפי ההגדרות */
export function T(p: { children: ReactNode; size?: number; font?: keyof typeof fonts; color?: string; style?: TextStyle; lines?: number; selectable?: boolean }) {
  const { c, fs } = useTheme();
  const size = fs(p.size ?? 17);
  return (
    <Text
      numberOfLines={p.lines}
      selectable={p.selectable}
      style={[{ fontFamily: fonts[p.font ?? "body"], fontSize: size, lineHeight: Math.round(size * 1.55), color: p.color ?? c.ink, writingDirection: "rtl" }, p.style]}
    >
      {p.children}
    </Text>
  );
}

export function Screen(p: { children: ReactNode; scroll?: boolean }) {
  const { c } = useTheme();
  const inner = <View style={styles.inner}>{p.children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {p.scroll === false ? inner : <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>{inner}</ScrollView>}
    </View>
  );
}

export function Rule({ style }: { style?: ViewStyle }) {
  const { c } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: c.rule, marginVertical: 14 }, style]} />;
}

export function Button(p: { label: string; onPress: () => void; kind?: "primary" | "ghost"; disabled?: boolean; testID?: string }) {
  const { c, fs } = useTheme();
  const primary = (p.kind ?? "primary") === "primary";
  return (
    <Pressable
      testID={p.testID}
      accessibilityRole="button"
      disabled={p.disabled}
      onPress={p.onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: primary ? c.accent : "transparent", borderColor: c.accent, opacity: p.disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: fs(16), color: primary ? c.accentInk : c.accent, textAlign: "center" }}>{p.label}</Text>
    </Pressable>
  );
}

export function Chip(p: { label: string; selected?: boolean; onPress?: () => void; testID?: string }) {
  const { c, fs } = useTheme();
  return (
    <Pressable
      testID={p.testID}
      onPress={p.onPress}
      accessibilityRole={p.onPress ? "button" : undefined}
      accessibilityState={{ selected: !!p.selected }}
      style={[styles.chip, { backgroundColor: p.selected ? c.accent : c.chip, borderColor: p.selected ? c.accent : c.rule }]}
    >
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: fs(14), color: p.selected ? c.accentInk : c.ink }}>{p.label}</Text>
    </Pressable>
  );
}

export function Loading({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
      <ActivityIndicator color={c.accent} />
      <T color={c.muted} style={{ textAlign: "center" }}>{label}</T>
    </View>
  );
}

export function Notice(p: { children: ReactNode; tone?: "warn" | "info" }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: p.tone === "warn" ? c.warnBg : c.chip, borderRadius: 8, padding: 12, marginVertical: 8 }}>
      <T size={15} color={p.tone === "warn" ? c.warn : c.muted}>{p.children}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingTop: 12 },
  btn: { borderWidth: 1.5, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 18, marginVertical: 6 },
  chip: { borderWidth: 1, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
});
