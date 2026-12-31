import { describe, expect, it } from "vitest";
import { shiftTime } from "@/lib/event-fields";
import {
  isMobileNumber,
  newDraft,
  requestLines,
  stepIssues,
  toRequest,
  today,
} from "@/lib/request-rules";
import { en } from "@/lib/translations/en";
import { fr } from "@/lib/translations/fr";
import type { EventDraft } from "@/lib/types";

const draft = (change: Partial<EventDraft> = {}): EventDraft => ({
  ...newDraft(false),
  eventType: "brunch",
  date: "2999-05-04",
  city: "Douala",
  name: "Marie",
  phone: "6 71 23 45 67",
  ...change,
});

describe("event request rules", () => {
  it("accepts a complete request on every step", () => {
    for (const step of ["event", "needs", "contact", "review"] as const)
      expect(stepIssues(draft(), step)).toEqual({});
  });
  it("names each field to correct", () => {
    expect(stepIssues(newDraft(false), "event")).toEqual({
      eventType: "required",
      date: "required",
      city: "required",
    });
    expect(stepIssues(newDraft(false), "contact")).toEqual({ name: "required", phone: "required" });
  });
  it("refuses a past date and accepts today", () => {
    expect(stepIssues(draft({ date: "2020-01-01" }), "event")).toEqual({ date: "pastDate" });
    expect(stepIssues(draft({ date: today() }), "event")).toEqual({});
  });
  it("asks to describe another kind of event", () => {
    expect(stepIssues(draft({ eventType: "other_event" }), "event")).toEqual({
      eventTypeOther: "required",
    });
  });
  it.each(["", "0", "1.5", "-2", "100001"])("refuses %s guests", (guests) => {
    expect(stepIssues(draft({ guests }), "event")).toEqual({ guests: "invalidNumber" });
  });
  it("needs a number of baristas only when one is wanted", () => {
    expect(stepIssues(draft({ baristaCount: "" }), "needs")).toEqual({});
    expect(stepIssues(draft({ barista: true, baristaCount: "" }), "needs")).toEqual({
      baristaCount: "invalidNumber",
    });
  });
  it("needs an email only to be answered by email", () => {
    expect(stepIssues(draft({ method: "email" }), "contact")).toEqual({ email: "required" });
    expect(stepIssues(draft({ email: "marie@" }), "contact")).toEqual({ email: "invalidEmail" });
  });
  it("accepts Cameroonian mobile numbers, however they are written", () => {
    for (const ok of ["671234567", "+237 6 71 23 45 67", "237671234567", "6.71.23.45.67"])
      expect(isMobileNumber(ok)).toBe(true);
    for (const bad of ["233421234", "0123456789", "+33612345678", "67123456"])
      expect(isMobileNumber(bad)).toBe(false);
  });
  it("sends readable details, with the contact in its own fields", () => {
    const request = toRequest(
      draft({ barista: true, wants: ["cart", "hot"], company: "ACME" }),
      fr,
    );
    expect(request).toMatchObject({ eventType: "Brunch", guests: 20, phone: "6 71 23 45 67" });
    expect(request.details).toContain("Ville ou quartier\u00a0: Douala");
    expect(request.details).toContain("Barista LUTIANO\u00a0: Oui (1)");
    expect(request.details).toContain(
      "Ce que vous souhaitez\u00a0: Boissons chaudes, Chariot à café mobile",
    );
    expect(request.details).toContain("Entreprise\u00a0: ACME");
    expect(request.details).not.toContain("Marie");
    expect(request.details).not.toContain("6 71");
  });
  it("keeps the details within what the API accepts", () => {
    const long = "x".repeat(1000);
    const request = toRequest(draft({ notes: long, address: long, city: long }), en);
    expect(request.details.length).toBeLessThanOrEqual(2000);
  });
  it("leaves empty answers out of the review", () => {
    expect(requestLines(draft(), en, "contact").map(([label]) => label)).toEqual([
      "Full name",
      "Mobile number",
      "Preferred way to reach you",
    ]);
  });
  it("moves the time by a quarter of an hour and wraps at midnight", () => {
    expect(shiftTime("09:00", 15)).toBe("09:15");
    expect(shiftTime("00:00", -15)).toBe("23:45");
  });
});
