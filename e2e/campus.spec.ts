import jsQR from "jsqr";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { expect, fresh, test } from "./base";

test("a campus from the first restroom to the refill", async ({ page, request }) => {
  await page.goto("/campus/new"); await page.getByLabel("Name").fill("Test College");
  await page.getByRole("combobox").fill("mumbai"); await page.getByRole("option", { name: /^Mumbai/ }).first().click();
  await page.getByRole("button", { name: "Start this campus" }).click();
  const link = (await page.locator("pre code").textContent())!;
  await page.getByRole("link", { name: "Add the first restroom" }).click(); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test College");
  await page.getByLabel("Building").fill("Science block"); await page.getByLabel("Floor").fill("Floor 3"); await page.getByRole("combobox", { name: "Tampons" }).selectOption("out"); await page.getByRole("combobox", { name: "Pads" }).selectOption("out");
  await page.getByRole("button", { name: "Add it to the map" }).click(); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Science block, Floor 3");

  await page.evaluate(() => localStorage.clear()); await page.goto(link);
  await expect(page.getByText("1 needs filling.")).toBeVisible(); expect(page.url()).not.toContain("#");
  await page.getByRole("button", { name: "Filled it" }).click(); await expect(page.getByText("Nothing needs filling right now.")).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download as a spreadsheet" }).click()]);
  expect(await readFile(await file.path(), "utf8")).toContain('"Science block, Floor 3"');
  const id = new URL(link).pathname.split("/")[2]!;
  expect(((await (await request.get("/api/v1/campuses")).json()) as { campuses: { id: string }[] }).campuses.map((c) => c.id)).not.toContain(id);
});
test("the refill list stays shut without the right key", async ({ page, request }) => {
  const { id } = (await (await request.post("/api/v1/campuses", { data: { name: "Locked", lat: 1, lon: 1 } })).json()) as { id: string };
  for (const key of ["", "wrong", "x".repeat(24)]) expect((await request.get(`/api/v1/campuses/${id}/board`, { headers: { Authorization: `Bearer ${key}` } })).status()).toBe(401);
  await page.goto(`/campus/${id}/board`); await page.getByLabel("Caretaker key").fill("wrong"); await page.getByRole("button", { name: "Open the list" }).click(); await expect(page.getByRole("alert").filter({ hasText: "does not open" })).toBeVisible();
  await page.goto("/campus/rutgers/board"); await expect(page.getByText("This campus has no caretaker yet.")).toBeVisible();
});
test("a caretaker cannot touch another campus", async ({ request }) => {
  const make = async (name: string) => (await (await request.post("/api/v1/campuses", { data: { name, lat: 1, lon: 1 } })).json()) as { id: string; key: string };
  const a = await make("Alpha"), b = await make("Beta"), spot = await fresh(request, { team: b.id, building: "B" });
  const post = (data: object) => request.post(`/api/v1/campuses/${a.id}/board`, { headers: { Authorization: `Bearer ${a.key}` }, data });
  expect((await post({ do: "refill", place: spot, pads: true, tampons: true })).status()).toBe(404);
  await post({ do: "remove", place: spot }); expect((await request.get(`/api/v1/places/${spot}`)).status()).toBe(200);
  for (const url of ["https://evil.example/x", "http://hooks.slack.com/x", "https://hooks.slack.com.evil.example/x", "https://hooks.slack.com:444/x", "javascript:1"]) expect((await post({ do: "hook", url })).status(), url).toBe(422);
});
test("the printed code really scans, and counts as being there", async ({ page, request }) => {
  const id = await fresh(request); await page.goto(`/p/${id}/sign`);
  const png = PNG.sync.read(await page.locator(".sign").screenshot({ scale: "device" })), hit = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(hit?.data).toMatch(new RegExp(`^http://localhost:\\d+/r/${id}\\?s=`));
  await page.goto(hit!.data); await page.getByRole("group", { name: "Pads" }).getByRole("button", { name: "Stocked" }).click(); await expect(page.getByText("Saved. Thank you.")).toBeVisible();
  const got = async () => ((await (await request.get(`/api/v1/places/${id}`)).json()) as { reports: { there?: boolean }[] }).reports;
  expect((await got())[0]!.there).toBe(true);
  const other = await fresh(request); await request.post("/api/v1/reports", { data: { place: other, kind: "none", sign: new URL(hit!.data).searchParams.get("s") } });
  expect(((await (await request.get(`/api/v1/places/${other}`)).json()) as { reports: { there?: boolean }[] }).reports[0]!.there).toBeUndefined();
});
test("the calendar stays on the device", async ({ page }) => {
  const sent: string[] = []; await page.goto("/calendar"); await page.waitForLoadState("networkidle"); page.on("request", (r) => sent.push(r.url()));
  await page.getByRole("button", { name: "Month before" }).click(); await page.getByRole("button", { name: "Month before" }).click();
  await page.locator(".day").nth(4).click(); await expect(page.getByText("One more to go")).toBeVisible();
  await page.getByRole("button", { name: "Month after" }).click(); await page.locator(".day").nth(2).click();
  await expect(page.getByText(/Most likely between/)).toBeVisible(); expect(sent).toEqual([]);
  await page.reload(); await expect(page.getByText(/Your usual cycle is/)).toBeVisible();
  page.on("dialog", (d) => void d.accept()); await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("Deleted. Nothing is left.")).toBeVisible(); expect(await page.evaluate(() => localStorage.getItem("hermap:days"))).toBeNull();
});
test("the guide and the letter answer", async ({ page }) => {
  await page.goto("/guide"); await page.getByRole("searchbox").fill("soaking pads and dizzy"); await expect(page.locator(".lines a").first()).toHaveText("When to get medical help");
  await page.goto("/gap/letter"); await page.getByLabel("Its name").fill("City College"); await page.getByLabel(/How many people/).fill("5000"); await page.getByLabel("A law to mention").selectOption("ca");
  const letter = page.getByLabel("Your letter"); await expect(letter).toHaveValue(/City College[\s\S]*Menstrual Equity for All Act[\s\S]*\$12,000 to \$35,000/);
});
test("the API is open, bounded and careful", async ({ request }) => {
  const near = await request.get("/api/v1/near?lat=40.7527&lon=-73.9772&products=1&format=geojson&limit=5"); expect(near.headers()["access-control-allow-origin"]).toBe("*"); expect(near.headers()["content-type"]).toContain("geo+json");
  expect(((await near.json()) as { features: object[] }).features.length).toBeGreaterThan(1);
  for (const u of ["/near?lat=95&lon=0", "/near?lat=a&lon=0", "/map?box=1,2,0,3&zoom=4", "/map?box=x&zoom=4", "/search?q=a"]) expect((await request.get(`/api/v1${u}`)).status(), u).toBe(400);
  for (const u of ["/api/v1/places/nope", "/p/nope", "/p/%E0%A4%A", "/campus/none", "/guide/none", "/r/campus-ru-w251381216"]) expect((await request.get(u)).status(), u).toBe(404);
  expect((await request.get(`/api/v1/search?q=${encodeURIComponent('"* OR name:')}`)).status()).toBe(200);
  const id = await fresh(request), r = (await (await request.post("/api/v1/reports", { data: { place: id, kind: "none" } })).json()) as { id: string };
  expect((await request.delete("/api/v1/reports", { data: { id: r.id, undo: "guess" } })).status()).toBe(403);
  expect((await request.post("/api/v1/reports", { data: { place: id, kind: "stock" } })).status()).toBe(422);
  expect((await request.post("/api/v1/reports", { data: { place: id, kind: "none", at: 1000 } })).status()).toBe(422);
  let last = 0; for (let i = 0; i < 16; i++) last = (await request.post("/api/v1/reports", { data: { place: id, kind: "none" } })).status(); expect(last).toBe(429);
});
test("opens with no signal after one visit", async ({ page, context }) => {
  await page.goto("/calendar"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.reload(); await page.waitForLoadState("networkidle"); await context.setOffline(true);
  await page.reload(); await expect(page.getByRole("heading", { name: "Mark your last period" })).toBeVisible();
  const kept = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search)))).flat());
  expect(kept.filter((u) => u.startsWith("/api") || u.includes("at="))).toEqual([]);
});
