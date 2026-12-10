import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { LlmError, type LlmCall, type DayFile } from "@daily-four/shared";
import { handle, safeEqual, type Env, type KV } from "../src/handler.js";
import { autoLenses, buildAnalysisPrompt } from "../src/prompt.js";

const lensesFile = JSON.parse(readFileSync(new URL("../../config/lenses.json", import.meta.url), "utf8"));
const day: DayFile = {
  schemaVersion: 1, date: "2026-11-25", generatedAt: "2026-11-25T04:00:00Z",
  stats: { feedsOk: 1, feedsFailed: 0, itemsCollected: 1, eventsFound: 1 },
  stories: [{
    id: "2026-11-25-1", rank: 1, headline: "הממשלה אישרה תוכנית לרכבת קלה", summary: "הממשלה אישרה תוכנית. הביצוע יחל בשנה הבאה.",
    whyItMatters: "תשתית לעשורים.", tag: "תשתיות", topic: "infrastructure-planning", region: "israel", singleSource: false,
    sources: [{ sourceId: "ynet", name: "ynet", lean: "מרכזי", lang: "he", title: "אושרה הרכבת", url: "https://ynet.co.il/1" }],
    lensSuggestions: [
      { lensId: "political-economy", question: "מי מרוויח?", kind: "core" },
      { lensId: "legal", question: "מה הסמכות?", kind: "core" },
      { lensId: "political-philosophy", question: "מה אומר הובס?", kind: "deep" },
    ],
  }],
};

class MemKV implements KV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
}

const BASE = "https://data.test";
function fakeFetch(url: string | URL | Request): Promise<Response> {
  const u = String(url);
  if (u === `${BASE}/data/2026-11-25.json`) return Promise.resolve(Response.json(day));
  if (u === `${BASE}/lenses.json`) return Promise.resolve(Response.json(lensesFile));
  return Promise.resolve(new Response("nf", { status: 404 }));
}

let env: Env;
let calls: LlmCall[];
let llmImpl: (c: LlmCall) => Promise<{ text: string; model: string; inputTokens: number; outputTokens: number }>;
const deps = () => ({
  fetch: fakeFetch as typeof fetch,
  now: () => new Date("2026-11-25T08:00:00Z"),
  llm: (c: LlmCall) => { calls.push(c); return llmImpl(c); },
  verifyOidc: async (t: string) => { if (t !== "good-oidc") throw new Error("bad"); return {}; },
});

const post = (body: unknown, token = "secret-token") =>
  new Request("https://w.test/analyze", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => {
  env = { CACHE: new MemKV(), APP_TOKEN: "secret-token", GEMINI_API_KEY: "x", DATA_BASE_URL: BASE, ANALYZE_MODELS: "m1,m2", MAX_PER_DAY: "3", MAX_PER_MINUTE: "10", GITHUB_REPOSITORY: "o/r", SETUP_CODE: "setup-123" };
  calls = [];
  llmImpl = async (c) => ({ text: `## מה ידוע\nניתוח מ-${c.model}`, model: c.model, inputTokens: 1, outputTokens: 1 });
});

describe("Worker ניתוח", () => {
  it("דוחה טוקן שגוי ובקשה לא תקינה", async () => {
    expect((await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }, "wrong"), env, deps())).status).toBe(401);
    expect((await handle(post({ storyId: "bad", lensIds: [] }), env, deps())).status).toBe(400);
    expect((await handle(post({ storyId: "2026-11-25-1", lensIds: ["nope"] }), env, deps())).status).toBe(400);
    expect((await handle(post({ storyId: "2026-11-25-9", lensIds: ["legal"] }), env, deps())).status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("בקשה חוזרת מגיעה מה-cache בלי לקרוא למודל, גם בסדר מישורים אחר", async () => {
    const r1 = await (await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal", "historical"] }), env, deps())).json();
    expect(r1.cached).toBe(false);
    expect(r1.label).toContain("AI");
    const r2 = await (await handle(post({ storyId: "2026-11-25-1", lensIds: ["historical", "legal"] }), env, deps())).json();
    expect(r2.cached).toBe(true);
    expect(r2.body).toBe(r1.body);
    expect(calls).toHaveLength(1);
  });

  it("ניתוח משולב מבקש שזירה ולא רצף; מישור יחיד לא", async () => {
    await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal", "historical", "sociological"] }), env, deps());
    expect(calls[0].prompt).toContain("ניתוח משולב של 3 מישורים");
    expect(calls[0].prompt).toContain("מחזקים זה את זה");
    await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps());
    expect(calls[1].prompt).toContain("ניתוח במישור אחד");
  });

  it("'בחר בשבילי' בוחר מישור מרכזי + מישור עמוק", async () => {
    expect(autoLenses(day.stories[0])).toEqual(["political-economy", "political-philosophy"]);
    const r = await (await handle(post({ storyId: "2026-11-25-1", lensIds: ["auto"] }), env, deps())).json();
    expect(r.lensIds).toEqual(["political-economy", "political-philosophy"]);
  });

  it("'העמק' מקבל את הגרסה הקצרה כדי לא לחזור עליה, ונשמר בנפרד", async () => {
    await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps());
    const deep = await (await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"], depth: "deep" }), env, deps())).json();
    expect(deep.depth).toBe("deep");
    expect(calls[1].prompt).toContain("הגרסה הקצרה שהקורא כבר קרא");
    expect(calls[1].prompt).toContain("ניתוח מ-m1");
  });

  it("תקרה יומית: חוסם ניתוחים חדשים אבל לא cache", async () => {
    for (const l of ["legal", "historical", "sociological"]) expect((await handle(post({ storyId: "2026-11-25-1", lensIds: [l] }), env, deps())).status).toBe(200);
    const blocked = await handle(post({ storyId: "2026-11-25-1", lensIds: ["cultural"] }), env, deps());
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error.code).toBe("daily_cap");
    expect((await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps())).status).toBe(200);
  });

  it("הגבלת קצב לדקה", async () => {
    env.MAX_PER_MINUTE = "1";
    expect((await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps())).status).toBe(200);
    const r = await handle(post({ storyId: "2026-11-25-1", lensIds: ["historical"] }), env, deps());
    expect((await r.json()).error.code).toBe("rate_limited");
  });

  it("עובר למודל הבא כשהראשון עמוס; מחזיר 503 כשכולם עמוסים ולא שומר ב-cache", async () => {
    llmImpl = async (c) => {
      if (c.model === "m1") throw new LlmError("busy", 503, true);
      return { text: "ok", model: c.model, inputTokens: 1, outputTokens: 1 };
    };
    expect((await (await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps())).json()).model).toBe("m2");
    llmImpl = async () => { throw new LlmError("busy", 503, true); };
    const r = await handle(post({ storyId: "2026-11-25-1", lensIds: ["historical"] }), env, deps());
    expect(r.status).toBe(503);
    expect([...(env.CACHE as MemKV).m.keys()].some((k) => k.includes("historical"))).toBe(false);
  });

  it("health ו-CORS", async () => {
    expect((await handle(new Request("https://w.test/health"), env, deps())).status).toBe(200);
    expect((await handle(new Request("https://w.test/analyze", { method: "OPTIONS" }), env, deps())).headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("safeEqual", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("", "")).toBe(false);
  });

  it("הפרומפט מסמן מקור יחיד", () => {
    const p = buildAnalysisPrompt({ ...day.stories[0], singleSource: true }, lensesFile.lenses.slice(0, 1), "normal", { minWords: 250, maxWords: 400, deepMaxWords: 900 });
    expect(p).toContain("מקור יחיד");
    expect(p).toContain("250-400 מילים");
  });
});

describe("לקוח Gemini", () => {
  it("תשובה שנקטעה (MAX_TOKENS) היא שגיאה ולא תוצאה", async () => {
    const { makeGemini } = await import("@daily-four/shared");
    const f = async () => Response.json({ candidates: [{ content: { parts: [{ text: "חצי משפט" }] }, finishReason: "MAX_TOKENS" }] });
    const llm = makeGemini("k", f as unknown as typeof fetch, 0);
    await expect(llm({ model: "m", system: "s", prompt: "p" })).rejects.toThrow(/נקטעה/);
  });

  it("503 נחשב עמוס (ניתן לניסיון חוזר)", async () => {
    const { makeGemini, LlmError } = await import("@daily-four/shared");
    const f = async () => new Response("busy", { status: 503 });
    const llm = makeGemini("k", f as unknown as typeof fetch, 0);
    const err = await llm({ model: "m", system: "s", prompt: "p" }).catch((e) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.retryable).toBe(true);
  });
});

describe("פרסום נתונים ומודל לצינור (OIDC)", () => {
  const req = (path: string, body: unknown, token = "good-oidc") =>
    new Request(`https://w.test${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });

  it("פרסום דורש OIDC תקין, בודק schema ונתיבים, ואז מוגש ב-/pub", async () => {
    const files = { "latest.json": JSON.stringify(day), "data/2026-11-25.json": JSON.stringify(day), "lenses.json": JSON.stringify(lensesFile) };
    expect((await handle(req("/publish", { files }, "bad"), env, deps())).status).toBe(401);
    expect((await handle(req("/publish", { files: { "../x": "{}" } }), env, deps())).status).toBe(400);
    expect((await handle(req("/publish", { files: { "latest.json": "{\"schemaVersion\":9}" } }), env, deps())).status).toBe(400);
    expect((await handle(req("/publish", { files }), env, deps())).status).toBe(200);
    const got = await handle(new Request("https://w.test/pub/latest.json"), env, deps());
    expect(got.status).toBe(200);
    expect((await got.json()).date).toBe("2026-11-25");
    expect((await handle(new Request("https://w.test/pub/secret.json"), env, deps())).status).toBe(404);
  });

  it("ניתוח קורא את הנתונים מ-KV גם בלי DATA_BASE_URL", async () => {
    await handle(req("/publish", { files: { "data/2026-11-25.json": JSON.stringify(day), "lenses.json": JSON.stringify(lensesFile) } }), env, deps());
    env.DATA_BASE_URL = undefined;
    expect((await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps())).status).toBe(200);
  });

  it("/llm דורש OIDC, מעביר את הקריאה למודל ומגביל ליום", async () => {
    env.MAX_PIPELINE_CALLS = "1";
    expect((await handle(req("/llm", { model: "gemini-x", system: "s", prompt: "p" }, "bad"), env, deps())).status).toBe(401);
    const r = await handle(req("/llm", { model: "gemini-x", system: "s", prompt: "p" }), env, deps());
    expect((await r.json()).model).toBe("gemini-x");
    expect((await handle(req("/llm", { model: "gemini-x", system: "s", prompt: "p" }), env, deps())).status).toBe(429);
    expect((await handle(req("/llm", { model: "evil", system: "s", prompt: "p" }), env, deps())).status).toBe(400);
  });

  it("/llm מחזיר 503 עם retryable כשהמודל עמוס", async () => {
    llmImpl = async () => { throw new LlmError("busy", 503, true); };
    const r = await handle(req("/llm", { model: "gemini-x", system: "s", prompt: "p" }), env, deps());
    expect(r.status).toBe(503);
    expect((await r.json()).error.retryable).toBe(true);
  });
});

describe("דף ההגדרה /setup", () => {
  const form = (key: string, code = "setup-123") => {
    const fd = new FormData();
    fd.set("key", key);
    return new Request(`https://w.test/setup?code=${code}`, { method: "POST", body: fd });
  };
  const googleFetch = (ok: boolean) => (async (u: string | URL | Request) =>
    String(u).includes("generativelanguage") ? new Response("{}", { status: ok ? 200 : 400 }) : fakeFetch(u)) as typeof fetch;

  it("קוד שגוי נחסם", async () => {
    expect((await handle(new Request("https://w.test/setup?code=nope"), env, deps())).status).toBe(403);
    expect((await handle(form("AIza" + "x".repeat(35), "nope"), env, deps())).status).toBe(403);
  });

  it("מפתח לא בפורמט או שנדחה ע\"י Google לא נשמר; תקין נשמר ולא מוצג", async () => {
    env.GEMINI_API_KEY = undefined;
    const d = { ...deps(), fetch: googleFetch(false) };
    expect((await handle(form("hello"), env, d)).status).toBe(400);
    expect((await handle(form("AIza" + "x".repeat(35)), env, d)).status).toBe(400);
    expect(await (env.CACHE as MemKV).get("secret:gemini_api_key")).toBeNull();
    const ok = await handle(form("AIza" + "y".repeat(35)), env, { ...deps(), fetch: googleFetch(true) });
    expect(ok.status).toBe(200);
    expect(await (env.CACHE as MemKV).get("secret:gemini_api_key")).toBe("AIza" + "y".repeat(35));
    const page = await (await handle(new Request("https://w.test/setup?code=setup-123"), env, deps())).text();
    expect(page).toContain("כבר מוגדר");
    expect(page).not.toContain("y".repeat(35));
    expect((await (await handle(new Request("https://w.test/health"), env, deps())).json()).hasKey).toBe(true);
  });
});

describe("אימות OIDC אמיתי (חתימה)", async () => {
  const { verifyGithubOidc, resetJwksCache } = await import("../src/oidc.js");
  const { subtle } = globalThis.crypto;
  const kp = (await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = { ...(await subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as ArrayBuffer).toString("base64url");
  const sign = async (claims: object, kid = "k1") => {
    const h = b64(new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid })));
    const p = b64(new TextEncoder().encode(JSON.stringify(claims)));
    const sig = await subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${p}`));
    return `${h}.${p}.${b64(sig)}`;
  };
  const jwksFetch = (async () => Response.json({ keys: [jwk] })) as unknown as typeof fetch;
  const now = 1_800_000_000_000;
  const good = { iss: "https://token.actions.githubusercontent.com", aud: "daily-four", exp: now / 1000 + 300, repository: "o/r", ref: "refs/heads/main" };
  const opts = { audience: "daily-four", repository: "o/r", ref: "refs/heads/main", fetch: jwksFetch, now };

  it("טוקן תקין עובר", async () => {
    resetJwksCache();
    expect((await verifyGithubOidc(await sign(good), opts)).repository).toBe("o/r");
  });
  it("repo אחר, קהל אחר, פג תוקף, ענף אחר או חתימה מזויפת נדחים", async () => {
    await expect(verifyGithubOidc(await sign({ ...good, repository: "evil/r" }), opts)).rejects.toThrow();
    await expect(verifyGithubOidc(await sign({ ...good, aud: "other" }), opts)).rejects.toThrow();
    await expect(verifyGithubOidc(await sign({ ...good, exp: now / 1000 - 600 }), opts)).rejects.toThrow();
    await expect(verifyGithubOidc(await sign({ ...good, ref: "refs/heads/evil" }), opts)).rejects.toThrow();
    const t = (await sign(good)).split(".");
    const forged = `${t[0]}.${Buffer.from(JSON.stringify({ ...good, repository: "o/r" , x: 1 })).toString("base64url")}.${t[2]}`;
    await expect(verifyGithubOidc(forged, opts)).rejects.toThrow(/חתימה/);
  });
});

describe("צימוד והעדפות", () => {
  it("דף הצימוד מציג את הטוקן רק עם קוד הגדרה נכון", async () => {
    expect((await handle(new Request("https://w.test/setup?code=nope&pair=1"), env, deps())).status).toBe(403);
    const page = await (await handle(new Request("https://w.test/setup?code=setup-123&pair=1"), env, deps())).text();
    expect(page).toContain("dailyfour://pair?token=secret-token");
    const setup = await (await handle(new Request("https://w.test/setup?code=setup-123"), env, deps())).text();
    expect(setup).toContain("pair=1");
    expect(setup).not.toContain("secret-token");
  });

  it("העדפות: דורש טוקן, בודק קלט, ונקרא ב-/pub/prefs.json; /publish לא יכול לדרוס", async () => {
    const req = (body: unknown, token = "secret-token") =>
      new Request("https://w.test/prefs", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    expect((await handle(req({ disabledSources: ["kan"] }, "bad"), env, deps())).status).toBe(401);
    expect((await handle(req({ disabledSources: ["../x"] }), env, deps())).status).toBe(400);
    expect((await handle(req({ disabledSources: ["kan", "bhol", "kan"] }), env, deps())).status).toBe(200);
    const got = await (await handle(new Request("https://w.test/pub/prefs.json"), env, deps())).json();
    expect(got.disabledSources).toEqual(["bhol", "kan"]);
    const pub = new Request("https://w.test/publish", { method: "POST", headers: { Authorization: "Bearer good-oidc" }, body: JSON.stringify({ files: { "prefs.json": "{}" } }) });
    expect((await handle(pub, env, deps())).status).toBe(400);
  });
});

describe("ניתוחים מוכנים מראש", () => {
  const noTok = (body: unknown) => new Request("https://w.test/analyze", { method: "POST", body: JSON.stringify(body) });
  it("ניתוח שב-cache מוגש בלי טוקן; ניתוח חדש בלי טוקן נדחה בלי לקרוא למודל", async () => {
    const miss = await handle(noTok({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, deps());
    expect(miss.status).toBe(401);
    expect((await miss.json()).error.code).toBe("not_prepared");
    expect(calls).toHaveLength(0);
    await handle(post({ storyId: "2026-11-25-1", lensIds: ["auto"] }), env, deps());
    const hit = await (await handle(noTok({ storyId: "2026-11-25-1", lensIds: ["auto"] }), env, deps())).json();
    expect(hit.cached).toBe(true);
    expect(calls).toHaveLength(1);
  });
  it("בלי מפתח Gemini: הודעה ברורה ולא שגיאה טכנית", async () => {
    env.GEMINI_API_KEY = undefined;
    const r = await handle(post({ storyId: "2026-11-25-1", lensIds: ["legal"] }), env, { ...deps(), llm: undefined } as any);
    expect(r.status).toBe(503);
    expect((await r.json()).error.code).toBe("not_prepared");
  });
});
