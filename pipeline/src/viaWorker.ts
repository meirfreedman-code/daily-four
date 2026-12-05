/**
 * הצינור ב-GitHub Actions לא מחזיק שום מפתח: הוא מזדהה מול ה-Worker בטוקן OIDC
 * שמונפק ל-workflow, וה-Worker מחזיק את מפתח Gemini ושומר את הנתונים.
 */
import { LlmError, type LlmFn } from "@daily-four/shared";

export const OIDC_AUDIENCE = "daily-four";

/** מבקש טוקן OIDC טרי מ-GitHub Actions (תוקף קצר, לכן לכל בקשה) */
export async function githubOidcToken(fetchImpl: typeof fetch = fetch): Promise<string> {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const tok = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !tok) throw new Error("אין טוקן OIDC: צריך permissions: id-token: write ב-workflow");
  const res = await fetchImpl(`${url}&audience=${OIDC_AUDIENCE}`, { headers: { Authorization: `bearer ${tok}` } });
  if (!res.ok) throw new Error(`OIDC ${res.status}`);
  return ((await res.json()) as { value: string }).value;
}

export function makeWorkerLlm(workerUrl: string, token: () => Promise<string>, fetchImpl: typeof fetch = fetch): LlmFn {
  return async (call) => {
    const res = await fetchImpl(`${workerUrl.replace(/\/$/, "")}/llm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
      body: JSON.stringify(call),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) {
      const retryable = data?.error?.retryable ?? (res.status === 429 || res.status >= 500);
      throw new LlmError(`Worker ${res.status}: ${data?.error?.message ?? ""}`, res.status, retryable);
    }
    return data;
  };
}

export async function publishToWorker(workerUrl: string, token: string, files: Record<string, string>, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`${workerUrl.replace(/\/$/, "")}/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) throw new Error(`פרסום ל-Worker נכשל: ${res.status} ${await res.text()}`);
}
