import type { OpeningPeriod } from "./types";

/** Days in a row with the same hours, for "Monday – Friday 07:00 – 20:00". No periods means closed. */
export interface HoursLine {
  from: number;
  to: number;
  periods: string[];
}

export function groupHours(hours: OpeningPeriod[]): HoursLine[] {
  const lines: HoursLine[] = [];
  for (let day = 1; day <= 7; day++) {
    const periods = hours
      .filter((h) => h.weekday === day)
      .map((h) => `${h.opens} – ${h.closes}`)
      .sort();
    const last = lines.at(-1);
    if (last && last.periods.join() === periods.join()) last.to = day;
    else lines.push({ from: day, to: day, periods });
  }
  return lines;
}
