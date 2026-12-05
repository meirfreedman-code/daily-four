import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, Loading, Notice, Screen, T } from "@/components/ui";
import { checkToken } from "@/lib/api";
import { updateSettings } from "@/lib/settings";

/** נפתח מהקישור dailyfour://pair?token=... שבדף ההגדרה */
export default function Pair() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ok" | "bad" | "offline">("checking");
  useEffect(() => {
    if (!token) return setState("bad");
    checkToken(token).then((r) => {
      if (r !== "bad") updateSettings({ token });
      setState(r);
    });
  }, [token]);
  return (
    <Screen>
      {state === "checking" && <Loading label="מחבר…" />}
      {state === "ok" && <T font="headline" size={22}>✅ האפליקציה מחוברת. אפשר לבקש ניתוחים.</T>}
      {state === "offline" && <Notice tone="warn">הטוקן נשמר, אבל אין חיבור כרגע לבדיקה. ננסה כשיחזור.</Notice>}
      {state === "bad" && <Notice tone="warn">הקישור לא תקין. כדאי לפתוח שוב את דף ההגדרה וללחוץ על "חבר את האפליקציה".</Notice>}
      {state !== "checking" && <Button label="להיום" onPress={() => router.replace("/")} />}
    </Screen>
  );
}
