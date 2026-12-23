/** Downloads the two official lists into .raw. The map data has its own script, overture.py. */
import { mkdirSync, writeFileSync } from "node:fs";

const AGENT = { "User-Agent": "hermap-data/2 (public restroom map)" };
async function get(url: string): Promise<Response> {
  const r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r;
}
mkdirSync(".raw", { recursive: true });
const nyc = (await (await get("https://data.cityofnewyork.us/resource/i7jb-7jku.json?$limit=20000")).json()) as unknown[];
writeFileSync(".raw/nyc.json", JSON.stringify(nyc));
const about = (await (await get("https://data.gov.au/data/api/3/action/package_show?id=national-public-toilet-map")).json()) as { result: { resources: { format: string; url: string }[] } };
const file = about.result.resources.find((r) => r.format === "CSV");
if (!file) throw new Error("The Australian list has no CSV any more. Look at its page.");
writeFileSync(".raw/au.csv", await (await get(file.url)).text());
writeFileSync(".raw/fetched.json", JSON.stringify({ at: new Date().toISOString().slice(0, 10) }));
console.log(`${nyc.length} New York rows, and the Australian list`);
