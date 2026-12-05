import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Loading, Notice, Screen, T } from "@/components/ui";
import { getIndex, savedDays } from "@/lib/api";
import { hebrewDate } from "@/lib/format";
import { useTheme } from "@/lib/theme";

type Row = { date: string; headlines: string[]; saved: boolean };

export default function Archive() {
  const router = useRouter();
  const { c } = useTheme();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    getIndex().then((r) => {
      const saved = new Set(savedDays());
      const fromIndex = r?.data.days ?? [];
      const all = new Map<string, Row>(fromIndex.map((d) => [d.date, { ...d, saved: saved.has(d.date) }]));
      for (const d of saved) if (!all.has(d)) all.set(d, { date: d, headlines: [], saved: true });
      setRows([...all.values()].sort((a, b) => b.date.localeCompare(a.date)));
      setOffline(!r || r.offline);
    });
  }, []);

  if (!rows) return <Screen><Loading label="טוען ארכיון…" /></Screen>;
  return (
    <Screen>
      {offline && <Notice tone="warn">אין חיבור. מוצגים רק ימים שנשמרו במכשיר.</Notice>}
      {rows.length === 0 && <Notice>עוד אין ימים בארכיון.</Notice>}
      {rows
        .filter((r) => !offline || r.saved)
        .map((r) => (
          <Pressable
            key={r.date}
            onPress={() => router.push({ pathname: "/day/[date]", params: { date: r.date } })}
            style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderColor: c.rule, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <T font="headline" size={19}>{hebrewDate(r.date)}</T>
              {r.saved && <T size={12} color={c.muted}>שמור במכשיר</T>}
            </View>
            {r.headlines.slice(0, 4).map((h, i) => (
              <T key={i} size={15} color={c.muted} lines={1}>· {h}</T>
            ))}
          </Pressable>
        ))}
    </Screen>
  );
}
