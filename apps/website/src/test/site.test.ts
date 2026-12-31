import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/config";
import { chooseLang, phoneOf } from "@/lib/language";
import { groupHours } from "@/lib/opening-hours";
import { deleteAccount, privacy, terms } from "@/lib/translations/legal";
import { en } from "@/lib/translations/en";
import { fr } from "@/lib/translations/fr";

describe("language", () => {
  it.each([
    ["en", "fr-FR", "en"],
    [undefined, "en-GB,en;q=0.9,fr;q=0.8", "en"],
    [undefined, "de-DE,fr;q=0.5,en;q=0.7", "en"],
    [undefined, "fr-CM,fr;q=0.9,en;q=0.8", "fr"],
    [undefined, "de-DE", "fr"],
    [undefined, undefined, "fr"],
    ["xx", "en", "en"],
  ])("cookie %s and browser %s give %s", (saved, accept, lang) => {
    expect(chooseLang(saved, accept)).toBe(lang);
  });
  it("has the same lists in both languages", () => {
    const shape = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(shape)
        : value && typeof value === "object"
          ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))
          : typeof value;
    expect(shape(fr)).toEqual(shape(en));
    for (const text of [terms, privacy, deleteAccount])
      expect(shape(text.fr)).toEqual(shape(text.en));
  });
});

it("tells a visitor's phone from a computer", () => {
  expect(phoneOf("Mozilla/5.0 (Linux; Android 14)")).toBe("android");
  expect(phoneOf("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)")).toBe("ios");
  expect(phoneOf("Mozilla/5.0 (Macintosh)")).toBeNull();
});

it("writes prices in francs without cents", () => {
  expect(formatPrice(1500, "fr")).toBe("1\u00a0500\u00a0XAF");
  expect(formatPrice(1250000, "en")).toBe("1,250,000\u00a0XAF");
  expect(formatPrice(500, "en")).toBe("500\u00a0XAF");
});

describe("opening hours", () => {
  const day = (weekday: number, opens = "07:00", closes = "20:00") => ({ weekday, opens, closes });
  it("joins days in a row with the same hours", () => {
    const hours = [1, 2, 3, 4, 5].map((d) => day(d)).concat(day(6, "08:00", "14:00"));
    expect(groupHours(hours)).toEqual([
      { from: 1, to: 5, periods: ["07:00 – 20:00"] },
      { from: 6, to: 6, periods: ["08:00 – 14:00"] },
      { from: 7, to: 7, periods: [] },
    ]);
  });
  it("keeps several periods on one day, in order", () => {
    expect(groupHours([day(1, "15:00", "20:00"), day(1, "07:00", "12:00")])[0]).toEqual({
      from: 1,
      to: 1,
      periods: ["07:00 – 12:00", "15:00 – 20:00"],
    });
  });
});
