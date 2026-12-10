/**
 * הכנה מראש של ניתוחים, מסביבת הענן של Claude (חלק מהריצה היומית).
 * ה-proxy מזריק את מפתח Gemini ואת הרשאת Cloudflare, כך שאין צורך שהמשתמש יכניס מפתח ל-Worker.
 * משתמש באותו קוד בדיוק של /analyze (פרומפט, מפתח cache, תווית), ושומר את התוצאות ב-KV של ה-Worker.
 * לכל ידיעה: כל מישור מוצע בנפרד + "בחר בשבילי" (auto). מה שכבר קיים ב-KV מדולג.
 * שימוש: NODE_USE_ENV_PROXY=1 npx tsx scripts/pregen.ts [YYYY-MM-DD]
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DayFile } from "@daily-four/shared";
import { handle, type KV } from "../src/handler.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ACCOUNT = "85315d1f6cbc233ee920320bb2a1c755";
const NAMESPACE = "ec26bf126ecf423fb1a33d987eaa2ddc";
const BASE = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/storage/kv/namespaces/${NAMESPACE}`;
const AUTH = { Authorization: "Bearer proxy-injected" };

/** ניתוחים ונתונים: ב-KV האמיתי. מוני מכסה: בזיכרון בלבד (לא לצרוך את המכסה היומית של המשתמש) */
const mem = new Map<string, string>();
const CACHE: KV = {
  async get(k) {
    if (!/^(analysis:|pub:)/.test(k)) return mem.get(k) ?? null;
    const r = await fetch(`${BASE}/values/${encodeURIComponent(k)}`, { headers: AUTH });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`KV get ${r.status}`);
    return r.text();
  },
  async put(k, v, opts) {
    if (!k.startsWith("analysis:")) return void mem.set(k, v);
    const q = opts?.expirationTtl ? `?expiration_ttl=${opts.expirationTtl}` : "";
    const r = await fetch(`${BASE}/values/${encodeURIComponent(k)}${q}`, { method: "PUT", headers: { ...AUTH, "Content-Type": "text/plain" }, body: v });
    if (!r.ok) throw new Error(`KV put ${r.status}: ${await r.text()}`);
  },
};

const fetchLocal: typeof fetch = async (input, init) => {
  const u = String(input);
  if (u.startsWith("https://data.local/")) {
    try {
      return new Response(await readFile(path.join(ROOT, "public", u.slice("https://data.local/".length)), "utf8"));
    } catch {
      return new Response("nf", { status: 404 });
    }
  }
  return fetch(input, init);
};

const config = JSON.parse(await readFile(path.join(ROOT, "config/config.json"), "utf8"));
// הנתונים נקראים מה-KV (מה שהאפליקציה רואה בפועל), ובהיעדרם מ-public/
const readDay = async (p: string) => JSON.parse((await CACHE.get(`pub:${p}`)) ?? (await readFile(path.join(ROOT, "public", p), "utf8"))) as DayFile;
const date = process.argv[2] ?? (await readDay("latest.json")).date;
const day = await readDay(`data/${date}.json`);
console.log(`📅 ${date}: ${day.stories.length} ידיעות`);
const env = {
  CACHE, APP_TOKEN: "pregen", GEMINI_API_KEY: "proxy-injected", DATA_BASE_URL: "https://data.local",
  ANALYZE_MODELS: config.models.analyze.join(","), MAX_PER_DAY: "1000", MAX_PER_MINUTE: "1000", GITHUB_REPOSITORY: "",
};

const jobs: { storyId: string; lensIds: string[] }[] = [];
for (const s of day.stories) {
  for (const l of s.lensSuggestions) jobs.push({ storyId: s.id, lensIds: [l.lensId] });
  jobs.push({ storyId: s.id, lensIds: ["auto"] });
}

let made = 0, cached = 0, failed = 0;
for (const j of jobs) {
  const t = Date.now();
  let status = 0, body: any = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await handle(
      new Request("https://w/analyze", { method: "POST", headers: { Authorization: "Bearer pregen" }, body: JSON.stringify({ ...j, depth: "normal" }) }),
      env as any,
      { fetch: fetchLocal, now: () => new Date() },
    );
    status = res.status;
    body = await res.json();
    if (status !== 503) break;
    await new Promise((r) => setTimeout(r, 20000 * attempt));
  }
  const tag = `${j.storyId} ${j.lensIds.join("+")}`;
  if (status === 200 && body.cached) cached++;
  else if (status === 200) made++;
  else failed++;
  console.log(`${status === 200 ? (body.cached ? "♻️ " : "✅") : "❌"} ${tag} · ${((Date.now() - t) / 1000).toFixed(0)}s${status !== 200 ? ` · ${body?.error?.message}` : ""}`);
}
console.log(`🧠 ניתוחים מוכנים מראש ל-${date}: ${made} חדשים, ${cached} כבר היו, ${failed} נכשלו`);
if (failed && !made && !cached) process.exit(1);
