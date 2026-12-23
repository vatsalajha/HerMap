import { describe, expect, it } from "vitest";
import { ago, because, look, order, type Report } from "@/core/stock";
import { SUPPLY } from "@/core/place";

const NOW = Date.UTC(2026, 11, 23, 12), H = 3_600_000;
let n = 0;
const r = (hours: number, x: Partial<Report>): Report => ({ id: String(n++), at: NOW - hours * H, kind: "stock", ...x });

describe("what is probably in the room", () => {
  it("says nothing when nobody has", () => { expect(look(undefined, [], NOW).state).toBe("unknown"); expect(look("yes", [], NOW).state).toBe("listed"); expect(look("none", [], NOW).state).toBe("none"); });
  it("follows one fresh report", () => { expect(look(undefined, [r(1, { pads: "ok" })], NOW)).toMatchObject({ state: "stocked", people: 1, pads: { state: "ok" } }); expect(look("free", [r(1, { pads: "out", tampons: "out" })], NOW).state).toBe("out"); });
  it("lets the newer report win", () => { expect(look(undefined, [r(1, { pads: "out" }), r(60, { pads: "ok" })], NOW).state).toBe("out"); expect(look(undefined, [r(60, { pads: "out" }), r(1, { pads: "ok" })], NOW).state).toBe("stocked"); });
  it("lets someone at the spot outweigh someone who is not", () => { expect(look(undefined, [r(1, { pads: "out", there: true }), r(1, { pads: "ok" })], NOW).pads!.state).toBe("low"); expect(look(undefined, [r(1, { pads: "out", there: true }), r(30, { pads: "ok" })], NOW).state).toBe("out"); });
  it("forgets after about a week, back to what the list says", () => { const old = [r(24 * 9, { pads: "out" })]; expect(look("free", old, NOW).state).toBe("listed"); expect(look(undefined, old, NOW).state).toBe("listed"); expect(look(undefined, [r(24 * 5, { pads: "out" })], NOW).state).toBe("out"); });
  it("starts again after a refill, for what was filled", () => {
    const l = look(undefined, [r(1, { kind: "refill", pads: "ok", there: true }), r(2, { pads: "out", tampons: "out" }), r(3, { pads: "out", tampons: "out" })], NOW);
    expect(l).toMatchObject({ state: "stocked", refilled: NOW - H }); expect(l.pads!.state).toBe("ok"); expect(because(l, {}, NOW, SUPPLY)).toBe("Filled by its caretaker an hour ago");
  });
  it("needs two people to close a place, and one visitor to open it again", () => {
    const shut = (h: number) => r(h, { kind: "gone" });
    expect(look("free", [shut(1)], NOW).state).toBe("listed"); expect(look("free", [shut(1), shut(5)], NOW).state).toBe("gone"); expect(look("free", [r(0.5, { pads: "ok" }), shut(1), shut(5)], NOW).state).toBe("stocked");
  });
  it("does not let one far-away tap erase a listed dispenser", () => { expect(look("yes", [r(1, { kind: "none" })], NOW).state).toBe("listed"); expect(look("yes", [r(1, { kind: "none", there: true })], NOW).state).toBe("none"); expect(look(undefined, [r(1, { kind: "none" })], NOW).state).toBe("none"); });
  it("ignores reports from the future", () => expect(look(undefined, [r(-5, { pads: "ok" })], NOW).state).toBe("unknown"));
});

describe("order and words", () => {
  const at = (away: number, state: "stocked" | "listed" | "unknown" | "out" | "none", open: boolean | null = null) => ({ away, look: { state, weight: 0, people: 0 }, open: { open } });
  it("puts likely help first, but not an hour away", () => { expect([at(100, "unknown"), at(900, "listed"), at(50, "none"), at(800, "stocked")].sort(order).map((x) => x.away)).toEqual([800, 900, 100, 50]); expect([at(9000, "listed"), at(100, "unknown")].sort(order)[0]!.away).toBe(100); });
  it("moves closed places down", () => expect([at(100, "listed", false), at(900, "listed", true)].sort(order)[0]!.away).toBe(900));
  it("speaks plainly about time", () => { expect(ago(NOW - 30_000, NOW)).toBe("just now"); expect(ago(NOW - 3 * H, NOW)).toBe("3 hours ago"); expect(ago(NOW - 26 * H, NOW)).toBe("yesterday"); expect(because(look(undefined, [r(2, { pads: "ok" })], NOW), {}, NOW, SUPPLY)).toBe("One visitor said so 2 hours ago"); });
});
