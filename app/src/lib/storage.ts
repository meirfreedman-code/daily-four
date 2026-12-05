import Storage from "expo-sqlite/kv-store";

/** אחסון מקומי פשוט (key-value) ששורד סגירת אפליקציה */
export const store = {
  get(key: string): string | null {
    try {
      return Storage.getItemSync(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      Storage.setItemSync(key, value);
    } catch {}
  },
  remove(key: string) {
    try {
      Storage.removeItemSync(key);
    } catch {}
  },
  keys(): string[] {
    try {
      return Storage.getAllKeysSync();
    } catch {
      return [];
    }
  },
};
