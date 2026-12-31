import type { Dict } from "./translations/en";

export const EVENT_GROUPS: {
  id: "corporate" | "private" | "social" | "other";
  types: (keyof Dict["eventCats"])[];
}[] = [
  {
    id: "corporate",
    types: ["corporate_breakfast", "conference", "seminar", "meeting", "corporate_gathering"],
  },
  {
    id: "private",
    types: ["private_breakfast", "private_brunch", "family", "private_celebration"],
  },
  { id: "social", types: ["brunch", "tea_time", "social_gathering", "memorial"] },
  { id: "other", types: ["other_event"] },
];

export const eventLabel = (t: Dict, type: string) =>
  (t.eventCats as Record<string, string>)[type] ?? type;
