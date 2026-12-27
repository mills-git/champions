import type { CalendarDay } from "@champions/db";

/** Today's date in the UK, where Champions is run from. */
export function todayInLondon(now: Date = new Date()): CalendarDay {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}
