/** What a restroom is known to have, before anyone reports on today's stock. */
export type Supply = "free" | "yes" | "some" | "paid" | "none";
export const SUPPLY: Record<Supply, string> = {
  free: "Free period products are listed here",
  yes: "A dispenser is listed here. It may take coins",
  some: "Free products are listed for some stalls or users only",
  paid: "A machine here sells period products",
  none: "Listed as having no period products",
};
export type Who = "all" | "w" | "m" | "wm";
export const WHO: Record<Who, string> = { all: "All genders", w: "Women", m: "Men", wm: "Women and men, separate" };

/** One restroom, machine or building. Unknown things are left out, never guessed. */
export type Place = {
  id: string; lat: number; lon: number; name?: string; cc?: string;
  kind?: "machine" | "building"; supply?: Supply; wheel?: "yes" | "limited" | "no"; who?: Who;
  change?: boolean; bin?: boolean; fee?: boolean; customers?: boolean; key?: boolean; shut?: boolean;
  /** OpenStreetMap's opening hours format, or the office's own words when they do not fit it. */
  hours?: string; hoursText?: string;
  floor?: string; where?: string; by?: string; inside?: string; insideName?: string; area?: string;
  /** The last day someone touched the entry at the source, and whether they said they had checked it. */
  seen?: string; checked?: boolean; url?: string;
  team?: string; teamName?: string; added?: string;
};
export type SourceId = "osm" | "nyc" | "au" | "campus" | "add";
export const sourceOf = (id: string): SourceId => { const s = id.slice(0, id.indexOf("-")); return (["osm", "nyc", "au", "campus"] as const).find((x) => x === s) ?? "add"; };

export type Source = { name: string; owner: string; url: string; licence: string; licenceUrl: string; says: string };
export const SOURCES: Record<Exclude<SourceId, "add">, Source> = {
  osm: { name: "OpenStreetMap", owner: "OpenStreetMap contributors, through Overture Maps", url: "https://www.openstreetmap.org", licence: "ODbL 1.0", licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/", says: "Public toilets and vending machines worldwide, mapped by volunteers. Few entries say anything about period products." },
  nyc: { name: "New York City public restrooms", owner: "City of New York", url: "https://data.cityofnewyork.us/City-Government/Public-Restrooms/i7jb-7jku", licence: "NYC Open Data terms of use", licenceUrl: "https://opendata.cityofnewyork.us/overview/", says: "Parks, libraries and stations, with whether each has a product dispenser. The city does not say if it is free or full." },
  au: { name: "National Public Toilet Map", owner: "Australian Government Department of Health, Disability and Ageing", url: "https://data.gov.au/data/dataset/national-public-toilet-map", licence: "CC BY 3.0 AU", licenceUrl: "https://creativecommons.org/licenses/by/3.0/au/", says: "Public toilets with access, opening hours and disposal bins. It does not record products." },
  campus: { name: "Rutgers buildings", owner: "OpenStreetMap contributors, through Overture Maps", url: "https://www.openstreetmap.org", licence: "ODbL 1.0", licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/", says: "Names and positions of buildings on the New Brunswick and Piscataway campuses. What is inside comes from visitors." },
};

const R = 6371000;
const rad = Math.PI / 180;
export function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const s = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** Streets are rarely straight, so a walk is taken as 1.3 times the direct line, at 4.8 km an hour. */
export const walk = (m: number) => Math.max(1, Math.round((m * 1.3) / 80));
export const placeName = (p: Pick<Place, "name" | "kind" | "where" | "insideName" | "by" | "floor">) =>
  p.insideName ? `${p.insideName}, ${p.floor ?? p.where ?? "restroom"}` : (p.name ?? (p.kind === "machine" ? "Period product machine" : p.by ? `Restroom, ${p.by}` : "Public restroom"));
