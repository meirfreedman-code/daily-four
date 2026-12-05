/** גרסת הדפדפן: localStorage (לתצוגה מקדימה ולבדיקות) */
export const store = {
  get(key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {}
  },
  remove(key: string) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {}
  },
  keys(): string[] {
    try {
      return Object.keys(globalThis.localStorage ?? {});
    } catch {
      return [];
    }
  },
};
