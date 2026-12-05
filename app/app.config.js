// מספר גרסה עולה אוטומטית בכל בנייה ב-GitHub, כדי שהטלפון יקבל עדכון על גבי הגרסה הקודמת
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, versionCode: Number(process.env.GITHUB_RUN_NUMBER || 1) },
});
