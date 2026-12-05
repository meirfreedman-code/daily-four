import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHANNEL = "daily";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** התראה מקומית אחת ביום. מבטל קודמות ומתזמן מחדש. מחזיר false אם אין הרשאה */
export async function scheduleDaily(enabled: boolean, hour: number, minute: number): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return true;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: "ארבע הידיעות היומיות", importance: Notifications.AndroidImportance.DEFAULT });
  }
  let perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: "ארבע", body: "ארבע הידיעות של היום מוכנות" },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, channelId: CHANNEL, hour, minute },
  });
  return true;
}
