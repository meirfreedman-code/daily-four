# CLAUDE.md

תקשר עם המשתמש בעברית. המשתמש אינו מפתח: הסבר כל פעולה ידנית צעד אחר צעד.

## אפליקציית התרגילים (`public/drills/`)
פרויקט נפרד באותו repo: PWA סטטי לשרטוט תרגילי כדורסל. JavaScript רגיל (ES modules) בלי build ובלי תלויות, בלי AI ובלי שרת.
- מתפרסם ל-`https://drills-board.daily-four-worker.workers.dev` (Cloudflare Worker שמכיל את הקבצים, `drills-deploy/`). GitHub Pages לא מופעל ב-repo, וה-proxy בענן חוסם העלאת assets, לכן הקבצים מוטמעים בקוד ה-Worker (`build.mjs`).
- פריסה ידנית מהענן: `cd drills-deploy && node build.mjs && CLOUDFLARE_API_TOKEN=proxy-injected NODE_USE_ENV_PROXY=1 npx -y wrangler@4 deploy`. אוטומטית: `.github/workflows/drills-pages.yml` (אם קיים הסוד `CLOUDFLARE_API_TOKEN`).
- מודל התרגיל (JSON) ב-`js/model.js`. זיהוי צורות ב-`js/recognize.js`, הסבר ב-`js/explain.js` (שתיהן פונקציות טהורות).
- בדיקות: `npm run test:drills`. שינוי ברשימת הקבצים => להוסיף ל-`FILES` ב-`sw.js` ולהעלות `VERSION`. כל שינוי בקבצים => להעלות `VERSION` כדי שהטלפון יתעדכן.
