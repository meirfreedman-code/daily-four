import { useEffect, useState } from "react";
import { Switch, TextInput, View } from "react-native";
import { Button, Chip, Notice, Rule, Screen, T } from "@/components/ui";
import { checkToken, getLenses, getSources, savePrefs } from "@/lib/api";
import { pad2, REGION_LABEL } from "@/lib/format";
import { scheduleDaily } from "@/lib/notifications";
import { TEXT_SCALES, updateSettings, useSettings, type ThemeMode } from "@/lib/settings";
import { fonts, useTheme } from "@/lib/theme";
import type { Lens } from "@/lib/types";

type Src = { id: string; name: string; lean: string; region: string; active: boolean };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <T font="headline" size={20} style={{ marginBottom: 8 }}>{title}</T>
      {children}
      <Rule />
    </View>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>{children}</View>;

export default function SettingsScreen() {
  const s = useSettings();
  const { c, fs } = useTheme();
  const [sources, setSources] = useState<Src[]>([]);
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [notifyMsg, setNotifyMsg] = useState("");
  const [prefsMsg, setPrefsMsg] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [tokenMsg, setTokenMsg] = useState("");

  useEffect(() => {
    getSources().then((r) => r && setSources(r.data.filter((x) => x.active)));
    getLenses().then((r) => r && setLenses(r.data.lenses));
  }, []);

  const setNotify = async (patch: Partial<{ notifyEnabled: boolean; notifyHour: number; notifyMinute: number }>) => {
    updateSettings(patch);
    const n = { ...s, ...patch };
    const ok = await scheduleDaily(n.notifyEnabled, n.notifyHour, n.notifyMinute);
    setNotifyMsg(ok ? "" : "לא ניתנה הרשאה להתראות. אפשר לאשר בהגדרות הטלפון ← אפליקציות ← ארבע ← התראות.");
  };

  const toggleSource = async (id: string) => {
    const next = s.disabledSources.includes(id) ? s.disabledSources.filter((x) => x !== id) : [...s.disabledSources, id];
    updateSettings({ disabledSources: next });
    const ok = await savePrefs(next);
    setPrefsMsg(ok ? "נשמר. ייכנס לתוקף בבחירת הידיעות של מחר בבוקר." : s.token ? "לא נשמר בשרת (אין חיבור?). ננסה בשינוי הבא." : "נשמר במכשיר. כדי שזה ישפיע על הבחירה צריך לחבר את האפליקציה (למטה).");
  };

  const toggleLens = (id: string) =>
    updateSettings({ preferredLenses: s.preferredLenses.includes(id) ? s.preferredLenses.filter((x) => x !== id) : [...s.preferredLenses, id] });

  const saveToken = async () => {
    const t = tokenInput.trim();
    if (!t) return;
    setTokenMsg("בודק…");
    const r = await checkToken(t);
    if (r === "bad") return setTokenMsg("הטוקן לא מתאים לשרת.");
    updateSettings({ token: t });
    setTokenInput("");
    setTokenMsg(r === "ok" ? "✅ מחובר." : "נשמר. אין חיבור כרגע לבדיקה.");
  };

  const themes: { v: ThemeMode; l: string }[] = [
    { v: "system", l: "לפי הטלפון" },
    { v: "light", l: "בהיר" },
    { v: "dark", l: "כהה" },
  ];
  const groups = ["israel", "regional", "international"];

  return (
    <Screen>
      <Section title="תצוגה">
        <Row>
          {themes.map((t) => (
            <Chip key={t.v} label={t.l} selected={s.themeMode === t.v} onPress={() => updateSettings({ themeMode: t.v })} />
          ))}
        </Row>
        <T size={15} font="bodySemi" style={{ marginTop: 12, marginBottom: 6 }}>גודל טקסט</T>
        <Row>
          {TEXT_SCALES.map((t) => (
            <Chip key={t.value} label={t.label} selected={s.textScale === t.value} onPress={() => updateSettings({ textScale: t.value })} />
          ))}
        </Row>
      </Section>

      <Section title="התראה יומית">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <T>"ארבע הידיעות של היום מוכנות"</T>
          <Switch value={s.notifyEnabled} onValueChange={(v) => setNotify({ notifyEnabled: v })} trackColor={{ false: c.rule, true: c.accent }} thumbColor={c.card} />
        </View>
        {s.notifyEnabled && (
          <View style={{ marginTop: 10 }}>
            <T size={15} font="bodySemi">שעה: {pad2(s.notifyHour)}:{pad2(s.notifyMinute)}</T>
            <Row>
              <Chip label="שעה מוקדמת" onPress={() => setNotify({ notifyHour: (s.notifyHour + 23) % 24 })} />
              <Chip label="שעה מאוחרת" onPress={() => setNotify({ notifyHour: (s.notifyHour + 1) % 24 })} />
              {[0, 15, 30, 45].map((m) => (
                <Chip key={m} label={`${pad2(s.notifyHour)}:${pad2(m)}`} selected={s.notifyMinute === m} onPress={() => setNotify({ notifyMinute: m })} />
              ))}
            </Row>
            <T size={13} color={c.muted} style={{ marginTop: 6 }}>הידיעות מוכנות בדרך כלל עד 06:30.</T>
          </View>
        )}
        {!!notifyMsg && <Notice tone="warn">{notifyMsg}</Notice>}
      </Section>

      <Section title="מקורות פעילים">
        <T size={14} color={c.muted}>מקור כבוי לא ישמש לבחירת הידיעות מהיום הבא.</T>
        {groups.map((g) => (
          <View key={g} style={{ marginTop: 10 }}>
            <T size={14} font="bodyBold" color={c.accent}>{REGION_LABEL[g]}</T>
            {sources
              .filter((x) => x.region === g)
              .map((x) => (
                <View key={x.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
                  <View style={{ flex: 1 }}>
                    <T size={16}>{x.name.replace(" (דרך Google News)", "")}</T>
                    <T size={12} color={c.muted}>{x.lean}</T>
                  </View>
                  <Switch value={!s.disabledSources.includes(x.id)} onValueChange={() => toggleSource(x.id)} trackColor={{ false: c.rule, true: c.accent }} thumbColor={c.card} />
                </View>
              ))}
          </View>
        ))}
        {!sources.length && <Notice>רשימת המקורות תיטען כשיהיה חיבור.</Notice>}
        {!!prefsMsg && <Notice>{prefsMsg}</Notice>}
      </Section>

      <Section title="מישורים מועדפים">
        <T size={14} color={c.muted} style={{ marginBottom: 8 }}>"בחר בשבילי" יעדיף את המישורים שסימנת, אם הם מוצעים לידיעה.</T>
        <Row>
          {lenses.map((l) => (
            <Chip key={l.id} label={l.name} selected={s.preferredLenses.includes(l.id)} onPress={() => toggleLens(l.id)} />
          ))}
        </Row>
      </Section>

      <Section title="טוקן אישי">
        <T size={15}>{s.token ? "✅ האפליקציה מחוברת לשרת הניתוחים." : "לא מחובר. גם בלי חיבור יש ניתוחים מוכנים מראש: כל מישור שמוצע לידיעה, ו\"בחר בשבילי\". חיבור מוסיף ניתוח משולב ו\"העמק\"."}</T>
        <T size={14} color={c.muted} style={{ marginTop: 6 }}>
          הדרך הקלה: לפתוח בטלפון את קישור ההגדרה וללחוץ "חבר את האפליקציה". אפשר גם להדביק כאן את הטוקן:
        </T>
        <TextInput
          value={tokenInput}
          onChangeText={setTokenInput}
          placeholder="הדבק טוקן"
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ borderWidth: 1, borderColor: c.rule, borderRadius: 8, padding: 10, marginTop: 8, color: c.ink, fontFamily: fonts.body, fontSize: fs(15), textAlign: "left", writingDirection: "ltr" }}
        />
        <Button label="שמור טוקן" onPress={saveToken} disabled={!tokenInput.trim()} />
        {!!tokenMsg && <T size={14}>{tokenMsg}</T>}
      </Section>

      <T size={12} color={c.muted} style={{ textAlign: "center" }}>ארבע · ניתוחים נוצרים ב-AI ונשמרים במכשיר</T>
    </Screen>
  );
}
