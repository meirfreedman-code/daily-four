import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Markdown } from "@/components/Markdown";
import { Button, Loading, Notice, Rule, Screen, T } from "@/components/ui";
import { analyze, ApiError, cachedAnalysis, findStoryLocal } from "@/lib/api";
import { AI_LABEL } from "@/lib/config";
import { useSettings } from "@/lib/settings";
import { useTheme } from "@/lib/theme";
import type { Analysis } from "@/lib/types";

type Part = { status: "idle" | "loading" | "done" | "error"; data?: Analysis; error?: ApiError };

export default function AnalysisScreen() {
  const { storyId, lenses } = useLocalSearchParams<{ storyId: string; lenses: string }>();
  const lensIds = (lenses ?? "auto").split(",").filter(Boolean);
  const { c } = useTheme();
  const { token } = useSettings();
  const story = findStoryLocal(storyId);
  const [normal, setNormal] = useState<Part>(() => {
    const hit = cachedAnalysis(storyId, lensIds, "normal");
    return hit ? { status: "done", data: hit } : { status: "idle" };
  });
  const [deep, setDeep] = useState<Part>({ status: "idle" });

  const run = useCallback(
    async (depth: "normal" | "deep", ids: string[]) => {
      const set = depth === "normal" ? setNormal : setDeep;
      set({ status: "loading" });
      try {
        set({ status: "done", data: await analyze(storyId, ids, depth) });
      } catch (e) {
        set({ status: "error", error: e instanceof ApiError ? e : new ApiError("הניתוח נכשל.", "unknown", true) });
      }
    },
    [storyId],
  );

  useEffect(() => {
    if (normal.status === "idle") run("normal", lensIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // אם כבר נשמר "העמק" במכשיר, מציגים אותו מיד
    if (normal.data && deep.status === "idle") {
      const hit = cachedAnalysis(storyId, normal.data.lensIds, "deep");
      if (hit) setDeep({ status: "done", data: hit });
    }
  }, [normal.data, deep.status, storyId]);

  const errorBox = (p: Part, retry: () => void) => (
    <View>
      <Notice tone="warn">{p.error?.message ?? "הניתוח נכשל."}</Notice>
      {p.error?.retryable !== false && <Button label="נסה שוב" onPress={retry} testID="retry" />}
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: normal.data?.title ?? "ניתוח" }} />
      {story && <T font="headline" size={20} color={c.muted}>{story.headline}</T>}
      <View style={{ backgroundColor: c.warnBg, borderRadius: 8, padding: 10, marginVertical: 10 }}>
        <T size={14} font="bodySemi" color={c.warn} style={{ textAlign: "center" }}>{AI_LABEL}</T>
      </View>
      {normal.data && <T font="headline" size={24}>{normal.data.title}</T>}
      {normal.status === "loading" && <Loading label="כותב ניתוח… זה לוקח בדרך כלל 20–40 שניות." />}
      {normal.status === "error" && errorBox(normal, () => run("normal", lensIds))}
      {normal.data && <Markdown text={normal.data.body} />}

      {normal.data && (
        <View style={{ marginTop: 12 }}>
          <Rule />
          {deep.status === "idle" && token && <Button kind="ghost" label="העמק" testID="deepen" onPress={() => run("deep", normal.data!.lensIds)} />}
          {deep.status === "idle" && !token && <T size={13} color={c.muted}>"העמק" נוצר לפי בקשה ודורש חיבור לשרת (הגדרות ← טוקן אישי).</T>}
          {deep.status === "loading" && <Loading label="מעמיק… עד דקה." />}
          {deep.status === "error" && errorBox(deep, () => run("deep", normal.data!.lensIds))}
          {deep.data && (
            <>
              <T font="headline" size={22}>העמקה</T>
              <Markdown text={deep.data.body} />
            </>
          )}
        </View>
      )}
    </Screen>
  );
}
