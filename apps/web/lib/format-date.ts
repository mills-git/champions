/** An ISO date as "16 December 2026", read as UTC so the day never shifts with the server's zone. */
export function formatDate(day: string) {
  return new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
