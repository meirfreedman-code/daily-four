import { useEffect, useState } from "react";
import { Stack, useLocalSearchParams } from "expo-router";
import { DayView } from "@/components/DayView";
import { Loading, Notice, Screen } from "@/components/ui";
import { getDay } from "@/lib/api";
import { hebrewDate } from "@/lib/format";
import type { DayFile } from "@/lib/types";

export default function Day() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const [day, setDay] = useState<DayFile | null | undefined>();
  useEffect(() => {
    getDay(date).then((r) => setDay(r?.data ?? null));
  }, [date]);
  return (
    <Screen>
      <Stack.Screen options={{ title: hebrewDate(date, false) }} />
      {day === undefined ? <Loading label="טוען…" /> : day === null ? <Notice tone="warn">היום הזה לא נשמר במכשיר ואין חיבור.</Notice> : <DayView day={day} />}
    </Screen>
  );
}
