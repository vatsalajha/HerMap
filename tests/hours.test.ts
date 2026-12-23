import { describe, expect, it } from "vitest";
import { fromAustralia, fromNewYork, span } from "@/core/hours";
import { openNow, sun } from "@/core/open";

const NY = { lat: 40.75, lon: -73.98 }, DELHI = { lat: 28.63, lon: 77.22 };
describe("reading the offices' own words", () => {
  it("reads clock ranges and refuses nonsense", () => { expect(span("8am-4pm")).toBe("08:00-16:00"); expect(span("12:30 pm - 6:00 pm")).toBe("12:30-18:00"); expect(span("6am-1am")).toBe("06:00-01:00"); expect(span("10:00 pm - 7:00 pm")).toBeUndefined(); expect(span("13am-4pm")).toBeUndefined(); expect(span("dawn to dusk")).toBeUndefined(); });
  it("reads a week", () => expect(fromNewYork("Sunday: Closed \nMonday: 10:00 am - 6:00 pm \nTuesday: 1:00 pm - 6:00 pm \nWednesday: 10:00 am - 6:00 pm \nThursday: 12:00 pm - 8:00 pm \nFriday: 10:00 am - 6:00 pm \nSaturday: 10:00 am - 5:00 pm").hours).toBe("Mo 10:00-18:00; Tu 13:00-18:00; We 10:00-18:00; Th 12:00-20:00; Fr 10:00-18:00; Sa 10:00-17:00; Su off"));
  it("keeps the words when a day makes no sense", () => { const h = fromNewYork("Sunday: Closed \nMonday: 10:00 pm - 7:00 pm \nTuesday: 1:00 pm - 6:00 pm \nWednesday: 10:00 am - 6:00 pm \nThursday: 12:00 pm - 8:00 pm \nFriday: 10:00 am - 6:00 pm \nSaturday: 10:00 am - 5:00 pm"); expect(h.hours).toBeUndefined(); expect(h.hoursText).toContain("10:00 pm - 7:00 pm"); });
  it("reads Australia", () => { expect(fromAustralia("OPEN: 24 hours").hours).toBe("24/7"); expect(fromAustralia("Currently closed").shut).toBe(true); expect(fromAustralia("OPEN: Daylight hours").hours).toBe("sunrise-sunset"); expect(fromAustralia("OPEN: Variable hours", "Closed on match days")).toEqual({ hoursText: "Variable hours. Closed on match days" }); });
});
describe("open now, on the place's own clock", () => {
  const at = (utc: string, p: { hours?: string; lat: number; lon: number; shut?: boolean }) => openNow(p, new Date(utc));
  it("uses the local time", () => { const h = "Mo-Su 08:00-16:00"; expect(at("2026-12-23T14:00:00Z", { ...NY, hours: h })).toEqual({ open: true, note: "Open until 4 pm" }); expect(at("2026-12-23T14:00:00Z", { ...DELHI, hours: h })).toEqual({ open: false, note: "Opens tomorrow at 8 am" }); });
  it("handles nights and closed days", () => { expect(at("2026-12-24T05:30:00Z", { ...NY, hours: "Mo-Su 06:00-01:00" })).toEqual({ open: true, note: "Open until 1 am" }); expect(at("2026-12-27T15:00:00Z", { ...NY, hours: "Mo-Sa 10:00-17:00; Su off" })).toEqual({ open: false, note: "Opens tomorrow at 10 am" }); });
  it("knows the sun", () => { const s = sun(NY.lat, NY.lon, new Date("2026-12-23T17:00:00Z"))!; expect(Math.abs(min(s.rise) - min("07:18"))).toBeLessThan(6); expect(Math.abs(min(s.set) - min("16:33"))).toBeLessThan(6); const d = sun(DELHI.lat, DELHI.lon, new Date("2026-06-21T06:00:00Z"))!; expect(Math.abs(min(d.rise) - min("05:24"))).toBeLessThan(6); expect(at("2026-12-23T23:00:00Z", { ...NY, hours: "sunrise-sunset" }).open).toBe(false); expect(sun(78, 15, new Date("2026-12-23T12:00:00Z"))).toBeNull(); });
  it("does not guess", () => { expect(at("2026-12-23T14:00:00Z", { ...NY })).toEqual({ open: null }); expect(at("2026-12-23T14:00:00Z", { ...NY, hours: "ask at the bar" }).open).toBeNull(); expect(at("2026-12-23T14:00:00Z", { ...NY, hours: "24/7", shut: true }).open).toBe(false); });
});
const min = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);
