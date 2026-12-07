type WeeklyHours = Record<string, string[][]>;

function parseHours(value: string | null): WeeklyHours | null {
  if (!value) return null;
  try {
    const raw: unknown = JSON.parse(value);
    if (!raw || typeof raw !== "object") return null;
    return raw as WeeklyHours;
  } catch { return null; }
}

export function isOpenNow(value: string | null, timeZone: string) {
  const schedule = parseHours(value);
  if (!schedule) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const day = (parts.find((part) => part.type === "weekday")?.value ?? "").toLowerCase();
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
    const now = hour * 60 + minute;
    return (schedule[day] ?? []).some(([start, end]) => {
      const [startHour, startMinute] = start.split(":").map(Number), [endHour, endMinute] = end.split(":").map(Number);
      return now >= startHour * 60 + startMinute && now < endHour * 60 + endMinute;
    });
  } catch { return false; }
}
