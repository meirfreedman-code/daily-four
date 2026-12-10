import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Button, Chip, Loading, Notice, Rule, Screen, T } from "@/components/ui";
import { findStoryLocal, getDay, lensesLocal } from "@/lib/api";
import { REGION_LABEL } from "@/lib/format";
import { pickForMe } from "@/lib/pick";
import { useSettings } from "@/lib/settings";
import { startSide, useTheme } from "@/lib/theme";
import type { Story } from "@/lib/types";

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const settings = useSettings();
  const [story, setStory] = useState<Story | null | undefined>(() => findStoryLocal(id));
  const [selected, setSelected] = useState<string[]>([]);
  const lenses = lensesLocal();
  const lensName = (lid: string) => lenses.find((l) => l.id === lid)?.name ?? lid;

  useEffect(() => {
    if (story) return;
    getDay(id.slice(0, 10)).then((r) => setStory(r?.data.stories.find((s) => s.id === id) ?? null));
  }, [id, story]);

  if (story === undefined) return <Screen><Loading label="טוען…" /></Screen>;
  if (story === null) return <Screen><Notice tone="warn">הידיעה לא נמצאה.</Notice></Screen>;

  const open = (lensIds: string[]) => router.push({ pathname: "/analysis", params: { storyId: story.id, lenses: lensIds.join(",") } });
  const toggle = (lid: string) => setSelected((s) => (s.includes(lid) ? s.filter((x) => x !== lid) : s.length >= 4 ? s : [...s, lid]));

  return (
    <Screen>
      <Stack.Screen options={{ title: story.tag }} />
      <T size={13} font="bodySemi" color={c.muted}>{story.tag} · {REGION_LABEL[story.region] ?? story.region}</T>
      <T font="headline" size={27} style={{ marginTop: 4 }}>{story.headline}</T>
      <T size={18} style={{ marginTop: 12 }}>{story.summary}</T>
      {story.singleSource && <Notice tone="warn">⚠︎ הידיעה מבוססת על מקור יחיד. כדאי לקרוא בזהירות.</Notice>}

      <View style={{ [startSide.border]: 3, borderColor: c.accent, [startSide.pad]: 12, marginTop: 16 }}>
        <T font="bodyBold" size={15} color={c.accent}>למה זה חשוב</T>
        <T size={17}>{story.whyItMatters}</T>
      </View>

      <Rule />
      <T font="headline" size={20}>מישורי ניתוח</T>
      <T size={14} color={c.muted} style={{ marginBottom: 6 }}>לחיצה על שאלה פותחת ניתוח. אפשר גם לסמן כמה מישורים ולקבל ניתוח משולב.</T>
      {story.lensSuggestions.map((s) => (
        <Pressable
          key={s.lensId}
          testID={`lens-${s.lensId}`}
          onPress={() => open([s.lensId])}
          style={({ pressed }) => ({ backgroundColor: c.card, borderColor: c.rule, borderWidth: 1, borderRadius: 10, padding: 14, marginVertical: 5, opacity: pressed ? 0.7 : 1 })}
        >
          <T size={13} font="bodySemi" color={s.kind === "deep" ? c.warn : c.accent}>
            {lensName(s.lensId)}
            {s.kind === "deep" ? " · מבט עמוק" : ""}
          </T>
          <T size={17}>{s.question}</T>
        </Pressable>
      ))}

      <T font="bodyBold" size={15} style={{ marginTop: 14 }}>ניתוח משולב</T>
      {!settings.token && <T size={13} color={c.muted}>ניתוח משולב נוצר לפי בקשה, ולכן דורש חיבור לשרת (הגדרות ← טוקן אישי). המישורים שלמעלה ו"בחר בשבילי" מוכנים מראש.</T>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 }}>
        {(lenses.length ? lenses : story.lensSuggestions.map((s) => ({ id: s.lensId, name: lensName(s.lensId) }))).map((l) => (
          <Chip key={l.id} label={l.name} selected={selected.includes(l.id)} onPress={() => toggle(l.id)} testID={`chip-${l.id}`} />
        ))}
      </View>
      <Button label={selected.length > 1 ? `נתח ב-${selected.length} מישורים יחד` : "סמן לפחות שני מישורים"} disabled={selected.length < 2} onPress={() => open(selected)} />
      <Button kind="ghost" label="בחר בשבילי" testID="pick-for-me" onPress={() => open(pickForMe(story, settings.preferredLenses, lenses, !!settings.token))} />

      <Rule />
      <T font="headline" size={20}>מקורות</T>
      {story.sources.map((s, i) => (
        <Pressable key={i} onPress={() => Linking.openURL(s.url)} accessibilityRole="link" style={{ paddingVertical: 8 }}>
          <T size={15} font="bodyBold">{s.name} <T size={13} color={c.muted}>({s.lean})</T></T>
          <T size={15} color={c.accent} style={{ textDecorationLine: "underline" }}>{s.title}</T>
        </Pressable>
      ))}
      <T size={12} color={c.muted} style={{ marginTop: 8 }}>הסיכום נכתב מחדש על סמך הכותרות והתקצירים שהמקורות מפרסמים. לכתבה המלאה — בקישור.</T>
    </Screen>
  );
}
