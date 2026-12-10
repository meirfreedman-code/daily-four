# CLAUDE.md

אפליקציית חדשות אישית: 4 ידיעות ביום בעברית + ניתוח לפי דרישה. המשתמש אינו מפתח: הסבר כל פעולה ידנית צעד אחר צעד, ותקשר בעברית.

## מבנה
npm workspaces: `shared/` (zod schema, לקוח Gemini REST), `pipeline/` (צינור יומי, tsx), `worker/` (Cloudflare Worker לניתוח). `app/` (Expo SDK 58, expo-router, מחוץ ל-workspaces, package-lock משלו).
הגדרות לעריכה: `config/sources.json`, `config/lenses.json`, `config/config.json`.

## כללים
- מודל: Gemini במסלול החינמי (בחירת המשתמש, בלי תשלום). שמות מודלים רק ב-`config.json`, כרשימה לפי סדר עדיפות (`withFallback`). מודלי Pro/Gemini 4 בתשלום — לא להשתמש.
- אין מפתחות API באפליקציה ואין סודות ב-GitHub. הצינור מזדהה מול ה-Worker ב-OIDC (`worker/src/oidc.ts`). מפתח Gemini רק ב-Worker (KV, דרך `/setup`).
- פריסת ה-Worker מהענן: `cd worker && CLOUDFLARE_API_TOKEN=proxy-injected CLOUDFLARE_ACCOUNT_ID=85315d1f6cbc233ee920320bb2a1c755 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt npx wrangler deploy`. קבצים מקומיים לא ב-git: `.app-token`, `.setup-code`.
- זכויות יוצרים: רק כותרת+תקציר מהפיד, ניסוח מקורי, תמיד קישור. לא לעקוף חסימות בוטים/חומות תשלום.
- לא להוסיף עובדות שלא במקורות. `singleSource` מסמן ידיעה ממקור יחיד.
- שינוי לא תואם ב-`DayFile` => להעלות `DAY_SCHEMA_VERSION`.

## אפליקציה (`app/`)
- RTL: `forcesRTL` בתוסף expo-localization + `I18nManager.forceRTL`. לא לקבוע `textAlign: right` (ב-Android RTL זה מתהפך); צד "התחלה" דרך `startSide` ב-`theme.ts`.
- `src/lib/types.ts` משכפל את ה-schema מ-`shared` (האפליקציה לא תלויה ב-zod). שינוי ב-`DayFile` => לעדכן גם שם.
- docs.expo.dev חסום בענן: לקרוא את קבצי `.d.ts` ב-node_modules. פקודות expo עם `EXPO_OFFLINE=1`.
- APK: `.github/workflows/android.yml` (prebuild + gradle, בלי EAS, arm64 בלבד). `android/` נוצר ולא נשמר ב-git.
- צימוד: דף `/setup?code=...&pair=1` מוביל ל-`dailyfour://pair?token=...`.

## בדיקות
`npm test` (vitest, כולל `app/test`). לאפליקציה: `cd app && npx tsc --noEmit -p .`. לפני commit: `npx -p typescript@5.9 tsc --noEmit -p pipeline`.
בסביבת הענן של Claude: `NODE_USE_ENV_PROXY=1`, ו-`GEMINI_API_KEY=proxy-injected` (ה-proxy מזריק את המפתח בכותרת x-goog-api-key).

## ריצה יומית של החדשות
משימה מתוזמנת של Claude מריצה כל בוקר את `scripts/daily-cloud.sh`: הצינור עם המפתח שה-proxy מזריק, פרסום ל-KV של ה-Worker (`scripts/publish-kv.mjs`, מפתחות `pub:`), ו-commit של הארכיון ל-main. ה-cron ב-GitHub כבוי.
אחרי הפרסום: `worker/scripts/pregen.ts` מכין מראש ניתוחים (כל מישור מוצע + auto) ושומר ב-KV. ניתוח שב-cache מוגש ב-`/analyze` גם בלי טוקן; ניתוח חדש דורש טוקן ומפתח ב-Worker.
מגבלות ידועות: ה-push מהמשימה המתוזמנת נדחה (403) כי ה-repo לא מוגדר כמקור שלה; ורשת הסביבה מאפשרת רק את האתרים הישראליים (מקורות בינלאומיים ו-Google News נכשלים). שתיהן דורשות אישור של המשתמש בהגדרות, לא לעקוף.

## אפליקציית התרגילים (`public/drills/`)
פרויקט נפרד באותו repo: PWA סטטי לשרטוט תרגילי כדורסל. JavaScript רגיל (ES modules) בלי build ובלי תלויות, בלי AI ובלי שרת.
- מתפרסם ל-`https://drills-board.daily-four-worker.workers.dev` (Cloudflare Worker שמכיל את הקבצים, `drills-deploy/`). GitHub Pages לא מופעל ב-repo, וה-proxy בענן חוסם העלאת assets, לכן הקבצים מוטמעים בקוד ה-Worker (`build.mjs`).
- פריסה ידנית מהענן: `cd drills-deploy && node build.mjs && CLOUDFLARE_API_TOKEN=proxy-injected NODE_USE_ENV_PROXY=1 npx -y wrangler@4 deploy`. אוטומטית: `.github/workflows/drills-pages.yml` (אם קיים הסוד `CLOUDFLARE_API_TOKEN`).
- מודל התרגיל (JSON) ב-`js/model.js`. זיהוי צורות ב-`js/recognize.js`, הסבר ב-`js/explain.js` (שתיהן פונקציות טהורות).
- בדיקות: `npm run test:drills`. שינוי ברשימת הקבצים => להוסיף ל-`FILES` ב-`sw.js` ולהעלות `VERSION`. כל שינוי בקבצים => להעלות `VERSION` כדי שהטלפון יתעדכן.
