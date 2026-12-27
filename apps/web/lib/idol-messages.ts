/** What people are told about the idol rules. Figures are passed in, and a rule that is off says nothing. */

export function newAccountNote(minAccountAgeHours: number): string | null {
  if (minAccountAgeHours === 0) return null;
  return `New accounts count after ${minAccountAgeHours} ${minAccountAgeHours === 1 ? "hour" : "hours"}.`;
}

export function changeLimitNote(cooldownDays: number): string | null {
  if (cooldownDays === 0) return null;
  const every = cooldownDays === 1 ? "day" : `${cooldownDays} days`;
  return `You can change your idol once every ${every}.`;
}

/** Gives the time too: on the last day, a date alone would seem to say "today" while still refusing. */
export function tooSoonMessage(nextChangeAt: Date, timeZone?: string): string {
  const when = nextChangeAt.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone });
  return `You can change your idol again on ${when}.`;
}
