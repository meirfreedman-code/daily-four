/** בדפדפן אין התראות מקומיות (תצוגה מקדימה בלבד) */
export async function scheduleDaily(_enabled: boolean, _hour: number, _minute: number): Promise<boolean> {
  return true;
}
