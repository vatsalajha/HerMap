import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cycles, ics, isDay, notable, plus } from "@/core/cycle";
import { lookUp, TOPICS } from "@/core/guide";
import { cost, letter } from "@/core/letter";
import { placeInput, reportInput } from "@/core/input";
import { metres, walk, type Place } from "@/core/place";
import { RULES } from "@/core/rights";
import { langFrom, WORDS } from "@/core/words";

const run = (start: string, n = 5) => Array.from({ length: n }, (_, i) => plus(start, i));
describe("calendar", () => {
  it("finds starts and guesses the next one", () => { const c = cycles([...run("2026-09-01"), ...run("2026-09-29"), ...run("2026-10-28"), ...run("2026-11-25")]); expect(c.starts).toEqual(["2026-09-01", "2026-09-29", "2026-10-28", "2026-11-25"]); expect(c.lengths).toEqual([28, 29, 28]); expect(c.next).toMatchObject({ likely: "2026-12-23", from: "2026-12-21", to: "2026-12-25" }); });
  it("does not split a period at a skipped day", () => expect(cycles(["2026-09-01", "2026-09-02", "2026-09-04"]).starts).toHaveLength(1));
  it("treats a long gap as a forgotten month", () => expect(cycles([...run("2026-01-01"), ...run("2026-08-01")]).next).toBeUndefined());
  it("points out what a doctor would ask about", () => { const d = [...run("2026-11-01", 9), ...run("2026-11-19")]; expect(notable(cycles(d), d, "2026-11-25")).toEqual(["A recent cycle was shorter than 21 days.", "A recent period lasted longer than 7 days."]); const e = run("2026-01-01"); expect(notable(cycles(e), e, "2026-06-01")).toHaveLength(1); });
  it("rejects dates that do not exist and writes a discreet reminder", () => { expect(isDay("2026-02-30")).toBe(false); expect(isDay("<b>")).toBe(false); const f = ics({ from: "2026-12-30", to: "2027-01-02" }, "Pack a spare"); expect(f).toContain("DTEND;VALUE=DATE:20270103"); expect(f.toLowerCase()).not.toContain("period"); });
});
describe("guide", () => {
  const first = (q: string) => lookUp(q)[0]?.slug;
  it("answers how people ask", () => { expect(first("can I sleep with a tampon")).toBe("how-often-to-change"); expect(first("cramps")).toBe("period-pain"); expect(first("blood clots")).toBe("heavy-bleeding"); expect(first("I have no pad with me")).toBe("nothing-with-you"); expect(first("how to wash cloth pads")).toBe("cloth-pads"); expect(lookUp("train to Boston")).toEqual([]); });
  it("shows help first when it sounds dangerous", () => { for (const q of ["soaking pads and feel dizzy", "fever after tampon", "chest pain cramps", "bleeding while pregnant"]) expect(first(q)).toBe("when-to-get-help"); });
  it("names a source for every medical topic", () => { for (const t of TOPICS) if (t.slug !== "nothing-with-you") expect(t.from.length, t.slug).toBeGreaterThan(0); for (const u of [...TOPICS.flatMap((t) => t.from), ...RULES]) expect(u.url).toMatch(/^https:\/\//); });
});
describe("letter", () => {
  it("does the sum and quotes the right law", () => { expect(cost(5000)).toEqual({ low: 12000, high: 35000 }); const t = letter({ kind: "college", place: "Rutgers", people: 5000, rule: "nj-college", name: "" }); expect(t).toContain("$12,000 to $35,000"); expect(t).toContain("bill before the New Jersey Legislature"); expect(t).toContain("[your name]"); expect(letter({ kind: "work", place: "", people: 0, name: "A" })).not.toContain("$"); });
});
describe("input", () => {
  it("keeps links and odd characters out of names", () => { const ok = { lat: 1, lon: 2 }; expect(placeInput.safeParse({ ...ok, name: "Go to https://x.y" }).success).toBe(false); expect(placeInput.safeParse({ ...ok, name: "a\u0000b" }).success).toBe(false); expect(placeInput.parse({ ...ok, name: "  City   Library " }).name).toBe("City Library"); expect(reportInput.safeParse({ place: "x", kind: "refill" }).success).toBe(false); });
  it("picks a language the page speaks", () => { expect(langFrom("hi-IN,hi;q=0.9,en;q=0.8")).toBe("hi"); expect(langFrom("de,ur;q=0.8")).toBe("ur"); expect(langFrom("constructor")).toBe("en"); expect(langFrom(null)).toBe("en"); const keys = Object.keys(WORDS.en).sort(); for (const w of Object.values(WORDS)) expect(Object.keys(w).filter((k) => k !== "dir").sort()).toEqual(keys); });
  it("measures a walk", () => { expect(Math.round(metres({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) / 1000)).toBe(111); expect(walk(400)).toBe(7); expect(walk(5)).toBe(1); });
});
describe("the snapshots", () => {
  const read = (f: string) => gunzipSync(readFileSync(new URL(`../data/${f}.ndjson.gz`, import.meta.url))).toString().split("\n").map((l) => JSON.parse(l) as Place);
  const about = JSON.parse(readFileSync(new URL("../data/about.json", import.meta.url), "utf8")) as Record<string, { places: number }>;
  it("have one valid entry for each id", () => { for (const f of ["nyc", "au", "campus"]) { const p = read(f); expect(p.length).toBe(about[f]!.places); expect(new Set(p.map((x) => x.id)).size).toBe(p.length); for (const x of p) if (!(Math.abs(x.lat) <= 90 && Math.abs(x.lon) <= 180)) throw new Error(x.id); } });
  it("agree with the city's own count", () => { const n = read("nyc"); expect(n.filter((p) => p.supply === "none").length).toBeGreaterThan(800); expect(n.filter((p) => p.supply === "yes" || p.supply === "some").length).toBe(38); });
});
