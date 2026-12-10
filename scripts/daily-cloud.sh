#!/usr/bin/env bash
# הריצה היומית של החדשות, מסביבת הענן של Claude (משימה מתוזמנת).
# ה-proxy של הסביבה מזריק את מפתח Gemini ואת הרשאת Cloudflare, כך שאין צורך בשום סוד.
# 1. מריץ את הצינור  2. מפרסם ל-KV של ה-Worker  3. שומר ארכיון ב-main
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch -q origin main
git checkout -q -B main origin/main
npm ci --no-audit --no-fund --loglevel=error

export NODE_USE_ENV_PROXY=1 GEMINI_API_KEY=proxy-injected
unset WORKER_URL
npm run -s pipeline
node scripts/publish-kv.mjs
# ניתוחים מוכנים מראש (כל מישור מוצע + "בחר בשבילי"). כשל כאן לא מפיל את הריצה.
(cd worker && npx tsx scripts/pregen.ts) || echo "⚠️ הכנת הניתוחים מראש נכשלה (הידיעות פורסמו)"

git config user.name "daily-four-bot"
git config user.email "daily-four-bot@users.noreply.github.com"
git add public/latest.json public/index.json public/data public/feeds-report.md public/feeds-report.json public/lenses.json public/sources.json
if ! git diff --cached --quiet; then
  git commit -q -m "data: $(TZ=Asia/Jerusalem date +%F)"
  for i in 1 2 3 4; do
    git pull -q --rebase origin main && git push -q origin main && break
    sleep $((i * 5))
  done
fi
echo "✅ הריצה היומית הסתיימה"
