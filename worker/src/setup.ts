/** דף ההגדרה בעברית: שדה אחד להדבקת מפתח Gemini */
export function setupPage(o: { state: "form" | "saved" | "has_key" | "bad_code"; code?: string; error?: string }): string {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const form = (title: string, note: string) => `
    <h1>${title}</h1>
    <p>${note}</p>
    <ol>
      <li>פותחים את <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a></li>
      <li>בשורה של המפתח לוחצים על סמל ההעתקה (שני ריבועים)</li>
      <li>מדביקים כאן ולוחצים "שמור"</li>
    </ol>
    ${o.error ? `<p class="err">${esc(o.error)}</p>` : ""}
    <form method="post" action="/setup?code=${encodeURIComponent(o.code ?? "")}">
      <input name="key" type="password" autocomplete="off" placeholder="AIza..." required dir="ltr">
      <button type="submit">שמור</button>
    </form>
    <p class="small">המפתח נבדק מול Google לפני השמירה, נשמר רק בשרת שלך ב-Cloudflare, ולעולם לא מוצג שוב.</p>`;
  const body =
    o.state === "bad_code"
      ? `<h1>קישור לא תקין</h1><p>הקישור לדף ההגדרה שגוי או ישן.</p>`
      : o.state === "saved"
        ? `<h1>✅ נשמר</h1><p>המפתח נבדק ונשמר. אפשר לסגור את הדף.</p>`
        : o.state === "has_key"
          ? form("המפתח כבר מוגדר ✅", "אין צורך לעשות כלום. אם רוצים להחליף מפתח, אפשר להדביק חדש:")
          : form("הגדרת מפתח Gemini", "צעד אחד ויחיד: מדביקים את המפתח פעם אחת.");
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ארבע · הגדרה</title><style>
body{font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;max-width:520px;margin:40px auto;padding:0 16px;line-height:1.6;background:#faf8f4;color:#222}
h1{font-size:1.5rem}input{width:100%;box-sizing:border-box;padding:12px;font-size:1rem;border:1px solid #bbb;border-radius:8px;margin:8px 0}
button{width:100%;padding:12px;font-size:1.1rem;border:0;border-radius:8px;background:#1f3a5f;color:#fff;cursor:pointer}
.err{color:#b00020;background:#fdecee;padding:8px 12px;border-radius:8px}.small{color:#666;font-size:.85rem}
@media (prefers-color-scheme:dark){body{background:#151515;color:#eee}input{background:#222;color:#eee;border-color:#444}.small{color:#aaa}}
</style></head><body>${body}</body></html>`;
}
