import { useSyncExternalStore } from "react";
import { store } from "./storage";

export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  themeMode: ThemeMode;
  textScale: number;
  notifyEnabled: boolean;
  notifyHour: number;
  notifyMinute: number;
  /** מקורות שהמשתמש השבית (נשלח לשרת; הצינור מדלג עליהם מהיום הבא) */
  disabledSources: string[];
  /** מישורים מועדפים: משמשים את "בחר בשבילי" */
  preferredLenses: string[];
  /** טוקן אישי לניתוחים, מגיע בצימוד */
  token: string;
}

export const DEFAULTS: Settings = {
  themeMode: "system",
  textScale: 1,
  notifyEnabled: true,
  notifyHour: 7,
  notifyMinute: 30,
  disabledSources: [],
  preferredLenses: [],
  token: "",
};

export const TEXT_SCALES = [
  { value: 0.9, label: "קטן" },
  { value: 1, label: "רגיל" },
  { value: 1.15, label: "גדול" },
  { value: 1.3, label: "גדול מאוד" },
];

const KEY = "settings:v1";
let current: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    const raw = store.get(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  store.set(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
