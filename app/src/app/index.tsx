import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { DayView } from "@/components/DayView";
import { Button, Loading, Notice, T } from "@/components/ui";
import { getLatest, getLenses } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import type { DayFile } from "@/lib/types";

export default function Today() {
  const { c } = useTheme();
  const [state, setState] = useState<{ day?: DayFile; offline?: boolean; failed?: boolean; loading: boolean }>({ loading: true });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const [r] = await Promise.all([getLatest(), getLenses()]);
    setState(r ? { day: r.data, offline: r.offline, loading: false } : { failed: true, loading: false });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={state.loading && !!state.day} onRefresh={load} tintColor={c.accent} />}
    >
      {state.day ? (
        <DayView day={state.day} offline={state.offline} isToday />
      ) : state.failed ? (
        <View style={{ paddingTop: 40 }}>
          <Notice tone="warn">אין חיבור לאינטרנט ועוד לא נשמר שום יום במכשיר.</Notice>
          <Button label="נסה שוב" onPress={load} />
        </View>
      ) : (
        <Loading label="טוען את ידיעות היום…" />
      )}
      {state.day && <T size={12} color={c.muted} style={{ textAlign: "center", marginTop: 24 }}>משיכה למטה מרעננת</T>}
    </ScrollView>
  );
}
