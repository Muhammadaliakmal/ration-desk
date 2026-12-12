/** Current calendar date at the desk, in Asia/Karachi (YYYY-MM-DD). */
export function karachiToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** Current Karachi calendar month (YYYY-MM). */
export function karachiMonth(): string {
  return karachiToday().slice(0, 7);
}
