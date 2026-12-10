import type { Lens, Story } from "./types";

/**
 * "בחר בשבילי": אם הוגדרו מישורים מועדפים ויש חפיפה עם ההצעות לידיעה, בוחרים מהם
 * (עד אחד מרכזי ואחד עמוק). אחרת "auto" והשרת בוחר (מרכזי ראשון + עמוק).
 */
export function pickForMe(story: Story, preferred: string[], lenses: Lens[], canCreate = true): string[] {
  // בלי חיבור לשרת רק "auto" מוכן מראש
  if (!canCreate) return ["auto"];
  const suggested = story.lensSuggestions.map((s) => s.lensId);
  const pref = suggested.filter((id) => preferred.includes(id));
  if (!pref.length) return ["auto"];
  const group = (id: string) => lenses.find((l) => l.id === id)?.group ?? story.lensSuggestions.find((s) => s.lensId === id)?.kind ?? "core";
  const core = pref.find((id) => group(id) === "core");
  const deep = pref.find((id) => group(id) === "deep");
  const picked = [core, deep].filter((x): x is string => !!x);
  if (picked.length === 1) {
    // משלימים מההצעות של הידיעה כדי לקבל שני מבטים
    const other = suggested.find((id) => id !== picked[0] && group(id) !== group(picked[0]));
    if (other) picked.push(other);
  }
  return picked;
}
