import { useEffect } from "react";
import { I18nManager, Platform, Pressable, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { FrankRuhlLibre_500Medium } from "@expo-google-fonts/frank-ruhl-libre/500Medium";
import { FrankRuhlLibre_700Bold } from "@expo-google-fonts/frank-ruhl-libre/700Bold";
import { Assistant_400Regular } from "@expo-google-fonts/assistant/400Regular";
import { Assistant_600SemiBold } from "@expo-google-fonts/assistant/600SemiBold";
import { Assistant_700Bold } from "@expo-google-fonts/assistant/700Bold";
import { fonts, useTheme } from "@/lib/theme";
import { getSettings } from "@/lib/settings";
import { scheduleDaily } from "@/lib/notifications";

SplashScreen.preventAutoHideAsync().catch(() => {});

// עברית: כל הממשק מימין לשמאל
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
if (Platform.OS === "web" && typeof document !== "undefined") {
  document.documentElement.dir = "rtl";
  document.documentElement.lang = "he";
}

function HeaderLink({ label, to }: { label: string; to: "/archive" | "/settings" }) {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <Pressable onPress={() => router.push(to)} hitSlop={10} accessibilityRole="link" style={{ paddingHorizontal: 6 }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: c.accent }}>{label}</Text>
    </Pressable>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ FrankRuhlLibre_500Medium, FrankRuhlLibre_700Bold, Assistant_400Regular, Assistant_600SemiBold, Assistant_700Bold });
  const { c, isDark } = useTheme();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  useEffect(() => {
    const s = getSettings();
    scheduleDaily(s.notifyEnabled, s.notifyHour, s.notifyMinute).catch(() => {});
  }, []);

  if (!loaded && !error) return null;

  return (
    <View style={{ flex: 1, direction: "rtl", backgroundColor: c.bg }}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.ink,
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: fonts.headline, fontSize: 20, color: c.ink },
          contentStyle: { backgroundColor: c.bg },
          headerBackButtonDisplayMode: "minimal",
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: "ארבע",
            headerRight: () => (
              <View style={{ flexDirection: "row", gap: 14 }}>
                <HeaderLink label="ארכיון" to="/archive" />
                <HeaderLink label="הגדרות" to="/settings" />
              </View>
            ),
          }}
        />
        <Stack.Screen name="story/[id]" options={{ title: "" }} />
        <Stack.Screen name="analysis" options={{ title: "ניתוח" }} />
        <Stack.Screen name="archive" options={{ title: "ארכיון" }} />
        <Stack.Screen name="day/[date]" options={{ title: "" }} />
        <Stack.Screen name="settings" options={{ title: "הגדרות" }} />
        <Stack.Screen name="pair" options={{ title: "חיבור" }} />
      </Stack>
    </View>
  );
}
