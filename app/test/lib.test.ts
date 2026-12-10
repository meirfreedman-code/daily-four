import { describe, it, expect } from "vitest";
import { parseMarkdown, parseInline } from "../src/lib/markdown";
import { pickForMe } from "../src/lib/pick";
import { hebrewDate, isEndOfDay, todayInIsrael } from "../src/lib/format";
import type { Lens, Story } from "../src/lib/types";

describe("markdown", () => {
  it("כותרות, רשימות, פסקאות והדגשה", () => {
    const b = parseMarkdown("## מה ידוע\nשורה אחת\nשורה שתיים\n\n- פריט **חשוב**\n1. ממוספר\n\nסוף");
    expect(b.map((x) => x.kind)).toEqual(["h", "p", "li", "li", "p"]);
    expect(b[1].text[0].text).toBe("שורה אחת שורה שתיים");
    expect(b[2].text).toEqual([{ text: "פריט ", bold: false }, { text: "חשוב", bold: true }]);
  });
  it("כוכבית בודדת לא נשארת בטקסט", () => {
    expect(parseInline("זה *נטוי* כאן").map((x) => x.text).join("")).toBe("זה נטוי כאן");
  });
});

const lenses = [
  { id: "legal", name: "משפטי", group: "core", description: "" },
  { id: "political-economy", name: "כלכלי", group: "core", description: "" },
  { id: "longue-duree", name: "ארוך", group: "deep", description: "" },
  { id: "ir-theory", name: 'יחב"ל', group: "deep", description: "" },
] as Lens[];
const story = {
  lensSuggestions: [
    { lensId: "legal", question: "?", kind: "core" },
    { lensId: "political-economy", question: "?", kind: "core" },
    { lensId: "longue-duree", question: "?", kind: "deep" },
  ],
} as Story;

describe("בחר בשבילי", () => {
  it("בלי העדפות: השרת בוחר", () => expect(pickForMe(story, [], lenses)).toEqual(["auto"]));
  it("בלי חיבור: תמיד auto (מוכן מראש)", () => expect(pickForMe(story, ["political-economy", "longue-duree"], lenses, false)).toEqual(["auto"]));
  it("העדפה שלא מוצעת לידיעה: השרת בוחר", () => expect(pickForMe(story, ["ir-theory"], lenses)).toEqual(["auto"]));
  it("מרכזי ועמוק מועדפים", () => expect(pickForMe(story, ["political-economy", "longue-duree"], lenses)).toEqual(["political-economy", "longue-duree"]));
  it("רק מרכזי מועדף: משלים בעמוק מההצעות", () => expect(pickForMe(story, ["political-economy"], lenses)).toEqual(["political-economy", "longue-duree"]));
});

describe("תאריכים", () => {
  it("תאריך עברי", () => expect(hebrewDate("2026-11-25")).toBe("יום רביעי, 25 בנובמבר 2026"));
  it("סוף היום רק אחרי 20:00 בישראל ורק ליום של היום", () => {
    const evening = new Date("2026-11-25T19:00:00Z"); // 21:00 בישראל
    expect(todayInIsrael(evening)).toBe("2026-11-25");
    expect(isEndOfDay("2026-11-25", evening)).toBe(true);
    expect(isEndOfDay("2026-11-24", evening)).toBe(false);
    expect(isEndOfDay("2026-11-25", new Date("2026-11-25T08:00:00Z"))).toBe(false);
  });
});
