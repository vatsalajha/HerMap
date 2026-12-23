import { test as base, type Page } from "@playwright/test";
import { randomInt } from "node:crypto";
/** Every test comes from its own address, so the request limits do not add up, and no test needs the map server. */
export const test = base.extend<{ ip: string }>({
  ip: async ({}, run) => { await run(`10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}`); },
  context: async ({ context, ip }, run) => {
    await context.setExtraHTTPHeaders({ "x-forwarded-for": ip });
    await context.route("https://tiles.openfreemap.org/**", (r) => r.fulfill({ json: { version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf", sources: {}, layers: [] } }));
    await run(context);
  },
  request: async ({ playwright, baseURL, ip }, run) => { const r = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-for": ip } }); await run(r); await r.dispose(); },
});
export { expect } from "@playwright/test";
export const NY = "/?at=40.7527,-73.9772&name=New+York";
export const pad = (p: Page) => p.getByRole("group", { name: "Pads" });
/** A fresh restroom, so that tests never read each other's reports. */
export async function fresh(request: import("@playwright/test").APIRequestContext, more: object = {}): Promise<string> {
  const r = await request.post("/api/v1/places", { data: { lat: 10 + Math.random(), lon: -140 + Math.random(), name: `Test hall ${randomInt(1e9)}`, ...more } });
  return ((await r.json()) as { id: string }).id;
}
