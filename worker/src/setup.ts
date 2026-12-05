const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** דף צימוד: מעביר את הטוקן האישי לאפליקציה דרך קישור dailyfour:// (רק עם קוד ההגדרה) */
export function pairPage(token: string | undefined): string {
  const link = token ? `dailyfour://pair?token=${encodeURIComponent(token)}` : "";
  const body = token
    ? `<h1>חיבור האפליקציה</h1><p>לחיצה על הכפתור פותחת את "ארבע" ושומרת בה את הטוקן האישי.</p><p><a class="btn" href="${escHtml(link)}">פתח את ארבע וחבר</a></p>
<p class="small">אם הכפתור לא פותח את האפליקציה: העתק את הטוקן הזה והדבק אותו באפליקציה, במסך הגדרות ← "טוקן אישי".</p><input readonly dir="ltr" value="${escHtml(token)}" onclick="this.select()">`
    : `<h1>אין טוקן</h1><p>לשרת לא הוגדר טוקן אפליקציה.</p>`;
  return shell(body);
}

/** דף ההגדרה בעברית: שדה אחד להדבקת מפתח Gemini */
export function setupPage(o: { state: "form" | "saved" | "has_key" | "bad_code"; code?: string; error?: string; pairUrl?: string }): string {
  const esc = escHtml;
  const pair = o.pairUrl ? `<hr><h2>חיבור האפליקציה בטלפון</h2><p>אחרי שהתקנת את האפליקציה "ארבע", פתח את הדף הזה <b>בטלפון</b> ולחץ:</p><p><a class="btn" href="${esc(o.pairUrl)}">חבר את האפליקציה</a></p>` : "";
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
        ? `<h1>✅ נשמר</h1><p>המפתח נבדק ונשמר.</p>${pair}`
        : o.state === "has_key"
          ? form("המפתח כבר מוגדר ✅", "אין צורך לעשות כלום. אם רוצים להחליף מפתח, אפשר להדביק חדש:") + pair
          : form("הגדרת מפתח Gemini", "צעד אחד ויחיד: מדביקים את המפתח פעם אחת.");
  return shell(body);
}

function shell(body: string): string {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ארבע · הגדרה</title><style>
body{font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;max-width:520px;margin:40px auto;padding:0 16px;line-height:1.6;background:#faf8f4;color:#222}
h1{font-size:1.5rem}input{width:100%;box-sizing:border-box;padding:12px;font-size:1rem;border:1px solid #bbb;border-radius:8px;margin:8px 0}
button{width:100%;padding:12px;font-size:1.1rem;border:0;border-radius:8px;background:#1f3a5f;color:#fff;cursor:pointer}
a.btn{display:block;text-align:center;padding:12px;border-radius:8px;background:#1f3a5f;color:#fff;text-decoration:none;font-size:1.1rem}.err{color:#b00020;background:#fdecee;padding:8px 12px;border-radius:8px}.small{color:#666;font-size:.85rem}
@media (prefers-color-scheme:dark){body{background:#151515;color:#eee}input{background:#222;color:#eee;border-color:#444}.small{color:#aaa}}
</style></head><body>${body}</body></html>`;
}
