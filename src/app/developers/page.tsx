import type { Metadata } from "next";
export const metadata: Metadata = { title: "Open data", description: "A free JSON and GeoJSON API. No key needed." };
const CALLS: [string, string, string][] = [
  ["GET /api/v1/near", "Restrooms around a point, surest first. Filters: products, open, wheel, change, bin, free (each =1) and who=w|m|all. Add format=geojson for a map layer.", "/api/v1/near?lat=40.7527&lon=-73.9772&products=1"],
  ["GET /api/v1/places/{id}", "One place with its status and the last reports.", "/api/v1/places/nyc-2fcfq4ekgq"],
  ["GET /api/v1/reports", "Every visitor report since a moment in milliseconds. Pass the returned next as since to continue. Reports are public domain (CC0).", "/api/v1/reports?since=0"],
  ["GET /api/v1/map", "Counts for a box, or single places from zoom 13.", "/api/v1/map?box=51.49,-0.2,51.53,-0.1&zoom=14"],
  ["GET /api/v1/search", "Towns and named places.", "/api/v1/search?q=dhaka"],
  ["GET /api/v1/campuses/{id}", "A campus with its buildings and restrooms.", "/api/v1/campuses/rutgers"],
  ["GET /api/v1/stats", "Counts by country and source.", "/api/v1/stats"],
];
export default function Developers() {
  return (
    <main id="main" className="wrap page">
      <div className="stack"><h1>Open data</h1><p className="big measure">Use it in your own app, campus map or research. There is no key and any website may call it. Please stay under 60 requests a minute, and credit OpenStreetMap contributors.</p></div>
      <ul className="lines">{CALLS.map(([c, t, x]) => <li key={c} className="stack tight" style={{ paddingBlock: "1rem" }}><h2 style={{ fontSize: "1.1rem" }}><code>{c}</code></h2><p className="measure">{t}</p><p><a href={x}><code>{x}</code></a></p></li>)}</ul>
      <section className="stack"><h2>Send a report</h2><p className="measure">For a smart dispenser or a campus app. kind is stock, none or gone. Levels are ok, low or out.</p><pre tabIndex={0}><code>{`curl -X POST https://your-site/api/v1/reports \\
  -H "Content-Type: application/json" \\
  -d '{"place":"nyc-2fcfq4ekgq","kind":"stock","pads":"ok","tampons":"out"}'`}</code></pre><p>The answer has an <code>undo</code> code. Send it back with DELETE to take the report away.</p></section>
    </main>
  );
}
