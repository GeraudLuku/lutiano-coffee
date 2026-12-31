export const REQUEST_STEPS = ["event", "needs", "contact", "review"] as const;
export type RequestStep = (typeof REQUEST_STEPS)[number];

export const VENUE_TYPES = [
  "office",
  "conference",
  "home",
  "eventHall",
  "hotel",
  "outdoor",
  "other",
] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

export const WANTS = ["hot", "cold", "pastries", "cart"] as const;
export const CONTACT_METHODS = ["phone", "whatsapp", "email"] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];
export const DEFAULT_START_TIME = "09:00";

export function shiftTime(value: string, minutes: number) {
  const [hour, minute] = (value || DEFAULT_START_TIME).split(":").map(Number);
  const total = ((hour ?? 9) * 60 + (minute ?? 0) + minutes + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
