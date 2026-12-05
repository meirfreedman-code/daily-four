const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

/** "יום שלישי, 25 בנובמבר 2026" מתוך YYYY-MM-DD */
export function hebrewDate(date: string, withWeekday = true): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const core = `${d} ב${MONTHS[m - 1]} ${y}`;
  return withWeekday ? `יום ${DAYS[wd]}, ${core}` : core;
}

/** תאריך מקומי בישראל כ-YYYY-MM-DD */
export function todayInIsrael(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** שעה בישראל (0-23) */
export function hourInIsrael(now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hour12: false }).format(now)) % 24;
}

/** אחרי 20:00 באותו יום: "זה מה שהיה היום" */
export function isEndOfDay(dayDate: string, now = new Date()): boolean {
  return dayDate === todayInIsrael(now) && hourInIsrael(now) >= 20;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const REGION_LABEL: Record<string, string> = { israel: "ישראל", regional: "אזורי", international: "עולם" };
