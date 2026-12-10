import {
  AnalyzeRequest, DayFile, LensesFile, analysisCacheKey, storyDate, withFallback, makeGemini, LlmError,
  type AnalyzeResponse, type LlmFn, type Lens,
} from "@daily-four/shared";
import { SYSTEM, buildAnalysisPrompt, autoLenses, type AnalysisSettings } from "./prompt.js";
import { verifyGithubOidc } from "./oidc.js";
import { pairPage, setupPage } from "./setup.js";

/** תת-קבוצה של Cloudflare KV שאנחנו משתמשים בה (קל לזייף בבדיקות) */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  CACHE: KV;
  /** טוקן אישי שהאפליקציה שולחת (Authorization: Bearer ...) */
  APP_TOKEN: string;
  /** אופציונלי: אם חסר, המפתח נקרא מ-KV (נשמר דרך דף ההגדרה /setup) */
  GEMINI_API_KEY?: string;
  /** קוד חד-פעמי לדף ההגדרה /setup */
  SETUP_CODE?: string;
  /** ה-repo שמורשה לפרסם נתונים ולהשתמש במודל (OIDC של GitHub Actions) */
  GITHUB_REPOSITORY: string;
  /** אופציונלי: מקור נתונים חיצוני (אם אין ב-KV) */
  DATA_BASE_URL?: string;
  /** רשימת מודלים מופרדת בפסיקים, לפי סדר עדיפות */
  ANALYZE_MODELS: string;
  /** תקרת ניתוחים חדשים (שלא מה-cache) ליום */
  MAX_PER_DAY?: string;
  /** תקרת ניתוחים חדשים לדקה */
  MAX_PER_MINUTE?: string;
  /** תקרת קריאות מודל של הצינור היומי ליום */
  MAX_PIPELINE_CALLS?: string;
}

export interface Deps {
  fetch: typeof fetch;
  now: () => Date;
  /** מאפשר להחליף את המודל בבדיקות */
  llm?: LlmFn;
  /** מאפשר להחליף את אימות ה-OIDC בבדיקות */
  verifyOidc?: (token: string) => Promise<unknown>;
}

export const LABEL = "ניתוח שנוצר ב-AI — כלי למחשבה, לא אמת מוחלטת";
export const OIDC_AUDIENCE = "daily-four";
const SETTINGS: AnalysisSettings = { minWords: 250, maxWords: 400, deepMaxWords: 900 };
const KEY_SLOT = "secret:gemini_api_key";
const PUB = "pub:";
/** נתיבים שמותר לפרסם */
const PUB_PATH = /^(latest\.json|index\.json|lenses\.json|sources\.json|feeds-report\.json|feeds-report\.md|prefs\.json|data\/\d{4}-\d{2}-\d{2}\.json)$/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...CORS, ...extra } });
}
function error(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}

/** השוואה בזמן קבוע כדי לא לחשוף את הטוקן דרך תזמון */
export function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

const bearer = (req: Request) => (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");

/** מונה פשוט ב-KV. לא אטומי, אבל מספיק למשתמש יחיד */
async function bump(kv: KV, key: string, ttl: number): Promise<number> {
  const n = Number((await kv.get(key)) ?? "0") + 1;
  await kv.put(key, String(n), { expirationTtl: ttl });
  return n;
}
async function peek(kv: KV, key: string): Promise<number> {
  return Number((await kv.get(key)) ?? "0");
}

export async function geminiKey(env: Env): Promise<string | null> {
  return env.GEMINI_API_KEY || (await env.CACHE.get(KEY_SLOT));
}

/** קובץ ציבורי: קודם מ-KV (מה שהצינור פרסם), ואם אין, מ-DATA_BASE_URL */
async function loadPub(env: Env, deps: Deps, p: string): Promise<string | null> {
  const v = await env.CACHE.get(PUB + p);
  if (v != null) return v;
  if (!env.DATA_BASE_URL) return null;
  const res = await deps.fetch(`${env.DATA_BASE_URL.replace(/\/$/, "")}/${p}`);
  return res.ok ? res.text() : null;
}

async function requireOidc(req: Request, env: Env, deps: Deps): Promise<Response | null> {
  const token = bearer(req);
  if (!token) return error(401, "unauthorized", "חסר טוקן");
  try {
    if (deps.verifyOidc) await deps.verifyOidc(token);
    else await verifyGithubOidc(token, { audience: OIDC_AUDIENCE, repository: env.GITHUB_REPOSITORY, ref: "refs/heads/main", fetch: deps.fetch });
    return null;
  } catch (e) {
    return error(401, "unauthorized", `אימות GitHub נכשל: ${(e as Error).message}`);
  }
}

function llmFor(env: Env, deps: Deps, key: string): LlmFn {
  return deps.llm ?? makeGemini(key, deps.fetch, 1);
}

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(req.url);
  const p = url.pathname;
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (p === "/health") return json({ ok: true, hasKey: !!(await geminiKey(env)) });
  if (p === "/setup") return handleSetup(req, env, deps, url);
  if (p.startsWith("/pub/") && req.method === "GET") return handlePubGet(env, deps, p.slice(5));
  if (p === "/publish" && req.method === "POST") return handlePublish(req, env, deps);
  if (p === "/llm" && req.method === "POST") return handleLlm(req, env, deps);
  if (p === "/analyze" && req.method === "POST") return handleAnalyze(req, env, deps);
  if (p === "/prefs" && req.method === "POST") return handlePrefs(req, env);
  return error(404, "not_found", "נתיב לא קיים");
}

// ---------- נתונים ציבוריים ----------

async function handlePubGet(env: Env, deps: Deps, path: string): Promise<Response> {
  if (!PUB_PATH.test(path)) return error(404, "not_found", "קובץ לא קיים");
  const body = await loadPub(env, deps, path);
  if (body == null) return error(404, "not_found", "קובץ לא קיים");
  const type = path.endsWith(".md") ? "text/markdown; charset=utf-8" : "application/json; charset=utf-8";
  return new Response(body, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=300", ...CORS } });
}

async function handlePublish(req: Request, env: Env, deps: Deps): Promise<Response> {
  const denied = await requireOidc(req, env, deps);
  if (denied) return denied;
  let files: Record<string, string>;
  try {
    files = ((await req.json()) as { files: Record<string, string> }).files;
    if (!files || typeof files !== "object") throw new Error();
  } catch {
    return error(400, "bad_request", "צריך {files: {path: content}}");
  }
  for (const [path, content] of Object.entries(files)) {
    if (!PUB_PATH.test(path) || path === "prefs.json" || typeof content !== "string") return error(400, "bad_path", `נתיב לא מורשה: ${path}`);
    if (/^data\/|^latest\.json$/.test(path) && !DayFile.safeParse(JSON.parse(content)).success) return error(400, "bad_schema", `${path} לא תואם ל-schema`);
    if (path === "lenses.json" && !LensesFile.safeParse(JSON.parse(content)).success) return error(400, "bad_schema", "lenses.json לא תקין");
  }
  for (const [path, content] of Object.entries(files)) await env.CACHE.put(PUB + path, content);
  return json({ ok: true, saved: Object.keys(files) });
}

// ---------- העדפות מהאפליקציה (מקורות מושבתים), נקראות ע"י הצינור ----------

async function handlePrefs(req: Request, env: Env): Promise<Response> {
  if (!safeEqual(bearer(req), env.APP_TOKEN)) return error(401, "unauthorized", "טוקן שגוי");
  let disabled: unknown;
  try {
    disabled = ((await req.json()) as { disabledSources?: unknown }).disabledSources;
  } catch {
    disabled = undefined;
  }
  if (!Array.isArray(disabled) || disabled.length > 100 || !disabled.every((x) => typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x)))
    return error(400, "bad_request", "צריך {disabledSources: [מזהי מקורות]}");
  const prefs = { disabledSources: [...new Set(disabled as string[])].sort(), updatedAt: new Date().toISOString() };
  await env.CACHE.put(PUB + "prefs.json", JSON.stringify(prefs));
  return json({ ok: true, ...prefs });
}

// ---------- מודל עבור הצינור היומי ----------

async function handleLlm(req: Request, env: Env, deps: Deps): Promise<Response> {
  const denied = await requireOidc(req, env, deps);
  if (denied) return denied;
  const key = await geminiKey(env);
  if (!key) return error(503, "no_key", "מפתח Gemini עוד לא הוגדר (דף /setup)");
  const call = (await req.json()) as { model: string; system: string; prompt: string; schema?: Record<string, unknown>; temperature?: number; maxOutputTokens?: number };
  if (!/^gemini-[\w.-]+$/.test(call.model ?? "") || typeof call.prompt !== "string") return error(400, "bad_request", "בקשת מודל לא תקינה");
  const dayKey = `quota:llm:${deps.now().toISOString().slice(0, 10)}`;
  if ((await peek(env.CACHE, dayKey)) >= Number(env.MAX_PIPELINE_CALLS ?? "30")) return error(429, "daily_cap", "תקרת קריאות הצינור ליום");
  await bump(env.CACHE, dayKey, 2 * 86400);
  try {
    return json(await llmFor(env, deps, key)(call));
  } catch (e) {
    const err = e as LlmError;
    return json({ error: { code: "model_error", message: err.message, retryable: !!err.retryable } }, err.status && err.status >= 400 ? err.status : 502);
  }
}

// ---------- ניתוח לפי דרישה ----------

async function handleAnalyze(req: Request, env: Env, deps: Deps): Promise<Response> {
  // ניתוח שכבר נוצר (cache) מוגש גם בלי טוקן: אין בו עלות ואין בו סוד. טוקן נדרש רק ליצירת ניתוח חדש.
  // טוקן שנשלח ושגוי נדחה מיד (כך האפליקציה בודקת צימוד).
  const sent = bearer(req);
  const authed = !!sent && safeEqual(sent, env.APP_TOKEN);
  if (sent && !authed) return error(401, "unauthorized", "טוקן שגוי");

  let body: AnalyzeRequest;
  try {
    body = AnalyzeRequest.parse(await req.json());
  } catch {
    return error(400, "bad_request", "בקשה לא תקינה: צריך storyId ו-lensIds");
  }

  const [dayRaw, lensesRaw] = await Promise.all([loadPub(env, deps, `data/${storyDate(body.storyId)}.json`), loadPub(env, deps, "lenses.json")]);
  const day = dayRaw ? DayFile.safeParse(JSON.parse(dayRaw)) : null;
  if (!day?.success) return error(404, "story_not_found", "הידיעה לא נמצאה");
  const story = day.data.stories.find((s) => s.id === body.storyId);
  if (!story) return error(404, "story_not_found", "הידיעה לא נמצאה");
  if (!lensesRaw) return error(500, "no_lenses", "רשימת המישורים לא נמצאה");
  const allLenses = LensesFile.parse(JSON.parse(lensesRaw)).lenses;

  const lensIds = body.lensIds.includes("auto") ? autoLenses(story) : [...new Set(body.lensIds)];
  const lenses = lensIds.map((id) => allLenses.find((l) => l.id === id)).filter((l): l is Lens => !!l);
  if (lenses.length !== lensIds.length) return error(400, "unknown_lens", "מישור ניתוח לא מוכר");

  const cacheKey = analysisCacheKey(story.id, lensIds, body.depth);
  const cached = await env.CACHE.get(cacheKey);
  if (cached) return json({ ...(JSON.parse(cached) as AnalyzeResponse), cached: true });
  if (!authed) return error(401, "not_prepared", "הניתוח הזה לא הוכן מראש. מוכנים מראש: כל מישור שמוצע לידיעה, ו\"בחר בשבילי\".");

  const key = await geminiKey(env);
  if (!key && !deps.llm) return error(503, "not_prepared", "הניתוח הזה לא הוכן מראש. מוכנים מראש: כל מישור שמוצע לידיעה, ו\"בחר בשבילי\".");

  // הגבלת קצב ותקרה יומית: נספרים רק ניתוחים חדשים (cache miss)
  const now = deps.now();
  const dayKey = `quota:day:${now.toISOString().slice(0, 10)}`;
  const minKey = `quota:min:${now.toISOString().slice(0, 16)}`;
  const maxDay = Number(env.MAX_PER_DAY ?? "15");
  const maxMin = Number(env.MAX_PER_MINUTE ?? "4");
  if ((await peek(env.CACHE, dayKey)) >= maxDay) return error(429, "daily_cap", `הגעת לתקרה היומית (${maxDay} ניתוחים חדשים). ניתוחים שכבר נוצרו עדיין זמינים.`);
  if ((await peek(env.CACHE, minKey)) >= maxMin) return error(429, "rate_limited", "יותר מדי בקשות בדקה. נסה שוב בעוד רגע.");
  await bump(env.CACHE, dayKey, 2 * 86400);
  await bump(env.CACHE, minKey, 120);

  // "העמק": אם יש גרסה קצרה ב-cache, מעבירים אותה כדי לא לחזור עליה
  const previous = body.depth === "deep" ? await env.CACHE.get(analysisCacheKey(story.id, lensIds, "normal")) : null;
  const prevBody = previous ? (JSON.parse(previous) as AnalyzeResponse).body : undefined;

  const models = env.ANALYZE_MODELS.split(",").map((m) => m.trim()).filter(Boolean);
  let text: string, model: string;
  try {
    const r = await withFallback(llmFor(env, deps, key ?? ""), models)({
      system: SYSTEM,
      prompt: buildAnalysisPrompt(story, lenses, body.depth, SETTINGS, prevBody),
      temperature: 0.6,
      // כולל טוקני "חשיבה" של המודל, לכן גבוה בהרבה מאורך הטקסט עצמו
      maxOutputTokens: body.depth === "deep" ? 24000 : 16000,
    });
    text = r.text.trim();
    model = r.model;
  } catch (e) {
    const busy = e instanceof LlmError && e.retryable;
    return error(busy ? 503 : 502, busy ? "model_busy" : "model_error", busy ? "המודל עמוס כרגע. נסה שוב בעוד דקה." : "הניתוח נכשל. נסה שוב.");
  }

  const result: AnalyzeResponse = {
    storyId: story.id,
    lensIds,
    depth: body.depth,
    title: lenses.map((l) => l.name).join(" · "),
    body: text,
    label: LABEL,
    model,
    cached: false,
    createdAt: now.toISOString(),
  };
  await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 400 * 86400 });
  return json(result);
}

// ---------- דף הגדרה: הדבקת מפתח Gemini פעם אחת ----------

async function handleSetup(req: Request, env: Env, deps: Deps, url: URL): Promise<Response> {
  const html = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  const code = url.searchParams.get("code") ?? "";
  if (!env.SETUP_CODE || !safeEqual(code, env.SETUP_CODE)) return html(setupPage({ state: "bad_code" }), 403);
  const hasKey = !!(await geminiKey(env));
  const pairUrl = env.APP_TOKEN ? `${url.origin}/setup?code=${encodeURIComponent(code)}&pair=1` : undefined;
  if (url.searchParams.get("pair") === "1") return html(pairPage(env.APP_TOKEN));
  if (req.method === "GET") return html(setupPage({ state: hasKey ? "has_key" : "form", code, pairUrl }));
  if (req.method !== "POST") return html(setupPage({ state: "form", code }), 405);

  const form = await req.formData();
  const key = String(form.get("key") ?? "").trim().replace(/^Bearer\s+/i, "");
  if (!/^AIza[0-9A-Za-z_-]{30,}$/.test(key)) return html(setupPage({ state: "form", code, error: "זה לא נראה כמו מפתח Gemini. מפתח תקין מתחיל ב-AIza ואורכו כ-39 תווים." }), 400);
  // בדיקה אמיתית מול Google לפני שמירה
  const check = await deps.fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
  if (!check.ok) return html(setupPage({ state: "form", code, error: `Google דחתה את המפתח (${check.status}). כדאי להעתיק אותו שוב מ-aistudio.google.com/apikey.` }), 400);
  await env.CACHE.put(KEY_SLOT, key);
  return html(setupPage({ state: "saved", code, pairUrl }));
}
