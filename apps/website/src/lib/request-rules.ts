import { DEFAULT_START_TIME, WANTS, type RequestStep } from "./event-fields";
import { eventLabel } from "./events";
import type { Dict } from "./translations/en";
import type { EventDraft, EventRequest } from "./types";

export type FieldIssue =
  "required" | "invalidEmail" | "invalidPhone" | "pastDate" | "invalidNumber";
export type FieldIssues = Partial<Record<keyof EventDraft, FieldIssue>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_DETAILS = 2000;

/** Today in Douala (UTC+1 all year), as the API reads it. */
export const today = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

/** A Cameroonian mobile number, written with or without spaces and +237: the same rule as the API. */
export const isMobileNumber = (value: string) =>
  /^(\+?237)?6\d{8}$/.test(value.replace(/[\s.()-]/g, ""));

const isCount = (value: string) => /^\d+$/.test(value.trim()) && Number(value) >= 1;

/** What to correct on a step, by field. Empty when the step is complete. */
export function stepIssues(d: EventDraft, step: RequestStep): FieldIssues {
  const issues: FieldIssues = {};
  const need = (field: keyof EventDraft) => {
    if (!String(d[field]).trim()) issues[field] = "required";
  };
  if (step === "event") {
    need("eventType");
    if (d.eventType === "other_event") need("eventTypeOther");
    need("date");
    if (d.date && d.date < today()) issues.date = "pastDate";
    need("startTime");
    need("city");
    if (!isCount(d.guests) || Number(d.guests) > 100_000) issues.guests = "invalidNumber";
    if (!isCount(d.hours)) issues.hours = "invalidNumber";
  }
  if (step === "needs" && d.barista && !isCount(d.baristaCount))
    issues.baristaCount = "invalidNumber";
  if (step === "contact") {
    need("name");
    need("phone");
    if (d.phone.trim() && !isMobileNumber(d.phone)) issues.phone = "invalidPhone";
    if (d.email.trim() && !EMAIL.test(d.email.trim())) issues.email = "invalidEmail";
    if (d.method === "email") need("email");
  }
  return issues;
}

export const newDraft = (barista: boolean): EventDraft => ({
  eventType: "",
  eventTypeOther: "",
  date: "",
  startTime: DEFAULT_START_TIME,
  hours: "3",
  guests: "20",
  venue: "",
  city: "",
  address: "",
  wants: [],
  barista,
  baristaCount: "1",
  notes: "",
  name: "",
  company: "",
  phone: "",
  email: "",
  method: "phone",
  website: "",
});

const eventName = (d: EventDraft, t: Dict) =>
  d.eventType === "other_event" ? d.eventTypeOther.trim() : eventLabel(t, d.eventType);

/** The request as label and value lines: what the visitor reviews, and what the team reads in the admin portal. */
export function requestLines(
  d: EventDraft,
  t: Dict,
  step: Exclude<RequestStep, "review">,
): [string, string][] {
  const f = t.events.fields;
  const lines: Record<Exclude<RequestStep, "review">, [string, string][]> = {
    event: [
      [f.eventType, eventName(d, t)],
      [f.date, `${d.date.split("-").reverse().join("/")} ${d.startTime}`],
      [f.hours, `${d.hours} h`],
      [f.guests, d.guests],
      [f.venue, d.venue && t.events.venues[d.venue]],
      [f.city, d.city.trim()],
      [f.address, d.address.trim()],
    ],
    needs: [
      [
        f.wants,
        WANTS.filter((w) => d.wants.includes(w))
          .map((w) => t.events.wants[w])
          .join(", "),
      ],
      [f.barista, d.barista ? `${t.common.yes} (${d.baristaCount})` : t.common.no],
      [f.notes, d.notes.trim()],
    ],
    contact: [
      [f.name, d.name.trim()],
      [f.company, d.company.trim()],
      [f.phone, d.phone.trim()],
      [f.email, d.email.trim()],
      [f.method, t.events.methods[d.method]],
    ],
  };
  return lines[step].filter(([, value]) => value);
}

export function toRequest(d: EventDraft, t: Dict): EventRequest {
  const f = t.events.fields;
  return {
    eventType: eventName(d, t),
    date: d.date,
    guests: Number(d.guests),
    // The name, phone and email travel in their own fields.
    details: [
      ...requestLines(d, t, "event"),
      ...requestLines(d, t, "needs"),
      ...requestLines(d, t, "contact").filter(
        ([label]) => label === f.company || label === f.method,
      ),
    ]
      .map(([label, value]) => `${label}${t.common.colon}${value}`)
      .join("\n")
      .slice(0, MAX_DETAILS),
    name: d.name.trim(),
    phone: d.phone.trim(),
    email: d.email.trim(),
    website: d.website,
  };
}
