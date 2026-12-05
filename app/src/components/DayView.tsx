import { View } from "react-native";
import { hebrewDate, isEndOfDay } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { DayFile } from "@/lib/types";
import { StoryCard } from "./StoryCard";
import { Notice, Rule, T } from "./ui";

export function DayView({ day, offline, isToday }: { day: DayFile; offline?: boolean; isToday?: boolean }) {
  const { c } = useTheme();
  return (
    <View>
      <T size={15} font="bodySemi" color={c.muted} style={{ textAlign: "center" }}>{hebrewDate(day.date)}</T>
      {offline && <Notice tone="warn">אין חיבור לאינטרנט. מוצג היום האחרון שנשמר במכשיר.</Notice>}
      <Rule style={{ marginBottom: 0, height: 2, backgroundColor: c.ink }} />
      {day.stories.map((s) => (
        <StoryCard key={s.id} story={s} />
      ))}
      <Rule style={{ height: 2, backgroundColor: c.ink }} />
      {isToday && isEndOfDay(day.date) ? (
        <T font="headlineRegular" size={18} color={c.muted} style={{ textAlign: "center", marginTop: 8 }}>זה מה שהיה היום.</T>
      ) : (
        <T size={14} color={c.muted} style={{ textAlign: "center" }}>אלה ארבע הידיעות. אין עוד מה לגלול.</T>
      )}
    </View>
  );
}
