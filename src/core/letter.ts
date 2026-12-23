import { RULES } from "./rights";

export type Kind = "college" | "school" | "work" | "library" | "other";
export const KINDS: Record<Kind, { name: string; people: string; whom: string }> = {
  college: { name: "University or college", people: "students", whom: "the Dean of Students" }, school: { name: "School", people: "pupils", whom: "the head of the school" },
  work: { name: "Workplace", people: "staff", whom: "the facilities manager" }, library: { name: "Library", people: "visitors", whom: "the library director" }, other: { name: "Somewhere else", people: "people", whom: "the person in charge" },
};
/** What it costs, from two published figures. Both count students who menstruate, for a year. */
export const COST = { low: 2.48, high: 7, lowFrom: { name: "Yonkers, New York, actual spending without dispensers", url: "https://thefacultylounge.org/2020/05/how-much-does-it-cost-to-put-free-tampons-and-pads-in-school-bathrooms-about-2-48-per-year/" }, highFrom: { name: "Free the Tampon estimate of 5 to 7 dollars, through Edutopia", url: "https://www.edutopia.org/article/how-build-menstruation-station-your-school" } };
const round = (n: number) => { const s = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / s) * s; };
export const cost = (people: number) => ({ low: round(people * COST.low), high: round(people * COST.high) });
export function letter(x: { kind: Kind; place: string; people: number; rule?: string; name: string; facts?: string }): string {
  const k = KINDS[x.kind], c = x.people > 0 ? cost(x.people) : null, rule = RULES.find((r) => r.id === x.rule), at = x.place.trim() || "[name of the place]", n = (v: number) => v.toLocaleString("en-US");
  return [
    `To ${k.whom} at ${at},`,
    `I am asking for free pads and tampons in the restrooms at ${at}.`,
    `Periods often start without warning. When there is nothing in the restroom, ${k.people} leave, improvise or go without. Soap and toilet paper are provided because everyone needs them. Period products belong next to them.`,
    ...(x.facts ? [x.facts] : []), ...(rule?.line ? [rule.line] : []),
    ...(c ? [`The cost is small. Published figures run from about $2.50 to $7 for each person who menstruates in a year. For about ${n(x.people)} people, that is roughly $${n(c.low)} to $${n(c.high)} a year for the products. Dispensers are extra, and a basket on a shelf costs almost nothing.`] : []),
    "I suggest a trial of one term in the busiest restrooms, women's and all-gender. A sign with a QR code would let people report an empty dispenser, so staff only walk to the ones that need filling. HerMap offers this for free.",
    "Could we meet for fifteen minutes to talk about it? Please let me know who looks after this and when they are free.",
    `Kind regards,\n${x.name.trim() || "[your name]"}`,
  ].join("\n\n");
}
