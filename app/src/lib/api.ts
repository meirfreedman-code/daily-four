import { DATA_URL, WORKER_URL } from "./config";
import { getSettings } from "./settings";
import { store } from "./storage";
import type { Analysis, DayFile, DayIndex, Lens } from "./types";

/** קריאה עם גיבוי מקומי: אם אין רשת, מחזירים את העותק האחרון שנשמר */
async function cachedJson<T>(path: string, opts: { preferCache?: boolean } = {}): Promise<{ data: T; offline: boolean } | null> {
  const key = `pub:${path}`;
  const local = store.get(key);
  if (opts.preferCache && local) return { data: JSON.parse(local) as T, offline: false };
  try {
    const r = await fetch(`${DATA_URL}/${path}`, { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    const data = JSON.parse(text) as T;
    store.set(key, text);
    return { data, offline: false };
  } catch {
    return local ? { data: JSON.parse(local) as T, offline: true } : null;
  }
}

export async function getLatest() {
  const r = await cachedJson<DayFile>("latest.json");
  if (r && r.data.schemaVersion === 1) store.set(`pub:data/${r.data.date}.json`, JSON.stringify(r.data));
  return r;
}

/** יום מהארכיון: ימים קודמים לא משתנים, לכן מעדיפים את העותק המקומי */
export const getDay = (date: string) => cachedJson<DayFile>(`data/${date}.json`, { preferCache: true });
export const getIndex = () => cachedJson<DayIndex>("index.json");
export const getLenses = () => cachedJson<{ lenses: Lens[] }>("lenses.json");
export const getSources = () => cachedJson<{ id: string; name: string; lean: string; region: string; active: boolean }[]>("sources.json");

/** כל הימים שנשמרו במכשיר (לארכיון אופליין) */
export function savedDays(): string[] {
  return store
    .keys()
    .map((k) => /^pub:data\/(\d{4}-\d{2}-\d{2})\.json$/.exec(k)?.[1])
    .filter((d): d is string => !!d)
    .sort()
    .reverse();
}

export function findStoryLocal(storyId: string): DayFile["stories"][number] | null {
  const raw = store.get(`pub:data/${storyId.slice(0, 10)}.json`);
  if (!raw) return null;
  return (JSON.parse(raw) as DayFile).stories.find((s) => s.id === storyId) ?? null;
}

export function lensesLocal(): Lens[] {
  const raw = store.get("pub:lenses.json");
  return raw ? (JSON.parse(raw) as { lenses: Lens[] }).lenses : [];
}

export class ApiError extends Error {
  constructor(message: string, public code: string, public retryable: boolean) {
    super(message);
  }
}

const analysisKey = (storyId: string, lensIds: string[], depth: string) => `analysis:${storyId}:${[...new Set(lensIds)].sort().join("+")}:${depth}`;

export function cachedAnalysis(storyId: string, lensIds: string[], depth: "normal" | "deep"): Analysis | null {
  const raw = store.get(analysisKey(storyId, lensIds, depth));
  return raw ? (JSON.parse(raw) as Analysis) : null;
}

export async function analyze(storyId: string, lensIds: string[], depth: "normal" | "deep"): Promise<Analysis> {
  const local = cachedAnalysis(storyId, lensIds, depth);
  if (local) return local;
  const token = getSettings().token;
  if (!token) throw new ApiError("האפליקציה עוד לא מחוברת לשרת. בהגדרות ← \"טוקן אישי\" יש הסבר איך לחבר.", "no_token", false);
  let r: Response;
  try {
    r = await fetch(`${WORKER_URL}/analyze`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ storyId, lensIds, depth }),
    });
  } catch {
    throw new ApiError("אין חיבור לאינטרנט. ניתוחים שכבר נפתחו זמינים גם בלי רשת.", "offline", true);
  }
  const body = (await r.json().catch(() => null)) as (Analysis & { error?: { code: string; message: string } }) | null;
  if (!r.ok || !body || body.error) {
    const code = body?.error?.code ?? `http_${r.status}`;
    const msg = body?.error?.message ?? "הניתוח נכשל.";
    throw new ApiError(msg, code, code !== "unauthorized" && code !== "unknown_lens" && code !== "story_not_found");
  }
  store.set(analysisKey(storyId, body.lensIds, depth), JSON.stringify(body));
  if (lensIds.join() !== body.lensIds.join()) store.set(analysisKey(storyId, lensIds, depth), JSON.stringify(body));
  return body;
}

export async function savePrefs(disabledSources: string[]): Promise<boolean> {
  const token = getSettings().token;
  if (!token) return false;
  try {
    const r = await fetch(`${WORKER_URL}/prefs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ disabledSources }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export async function checkToken(token: string): Promise<"ok" | "bad" | "offline"> {
  try {
    // בקשה ריקה: טוקן נכון => 400 (קלט חסר), טוקן שגוי => 401. לא צורך מכסה.
    const r = await fetch(`${WORKER_URL}/analyze`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}" });
    return r.status === 401 ? "bad" : "ok";
  } catch {
    return "offline";
  }
}
