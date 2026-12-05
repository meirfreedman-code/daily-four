# ארבע — האפליקציה (Expo / React Native)

אפליקציית Android בעברית, מימין לשמאל. קוראת את הנתונים מה-Worker (`/pub/...`) ומבקשת ניתוחים ב-`/analyze`.
אין בה אף מפתח: הטוקן האישי מגיע בצימוד (קישור `dailyfour://pair?token=...` מדף ההגדרה) ונשמר רק במכשיר.

## מסכים (`src/app/`)
| קובץ | מסך |
|---|---|
| `index.tsx` | היום: 4 כרטיסים, בלי גלילה אינסופית, "זה מה שהיה היום" אחרי 20:00 |
| `story/[id].tsx` | ידיעה: תקציר, למה זה חשוב, מקורות עם נטייה וקישור, הצעות מישורים, ניתוח משולב, "בחר בשבילי" |
| `analysis.tsx` | ניתוח: התווית הקבועה, טקסט, "העמק", "נסה שוב" בכשל |
| `archive.tsx`, `day/[date].tsx` | ארכיון (ימים שנשמרו זמינים גם בלי רשת) |
| `settings.tsx` | ערכת צבעים, גודל טקסט, שעת התראה, מקורות פעילים, מישורים מועדפים, טוקן |
| `pair.tsx` | יעד הקישור לצימוד |

## לוגיקה (`src/lib/`)
- `api.ts` — קריאה לנתונים עם עותק מקומי (אופליין), ניתוחים נשמרים במכשיר.
- `storage.ts` — expo-sqlite/kv-store (בדפדפן: localStorage).
- `notifications.ts` — התראה מקומית יומית אחת.
- `settings.ts`, `theme.ts`, `markdown.ts`, `pick.ts`, `format.ts`.

מקורות שמושבתים בהגדרות נשלחים ל-Worker (`POST /prefs`), והצינור היומי מדלג עליהם מהבוקר הבא.

## בנייה
APK נבנה אוטומטית ב-GitHub Actions (`.github/workflows/android.yml`) בכל שינוי ב-`app/`, ומתפרסם ב:
https://github.com/meirfreedman-code/daily-four/releases/latest/download/daily-four.apk

בדיקות: `npm run test:app` מהשורש. בדיקת טיפוסים: `cd app && npx tsc --noEmit -p .`.
תצוגה בדפדפן: `cd app && npx expo export -p web` (בענן: `EXPO_OFFLINE=1`).
