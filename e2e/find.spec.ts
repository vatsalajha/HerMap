import AxeBuilder from "@axe-core/playwright";
import { expect, fresh, NY, pad, test } from "./base";

test("finds a listed dispenser from a town's name", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox").fill("new yor");
  await page.getByRole("option", { name: /^New York/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Near New York");
  await expect(page.getByRole("heading", { name: /should have products/ })).toBeVisible();
  await page.goto(NY);
  await page.getByRole("link", { name: /Stavros Niarchos Foundation Library/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Stavros Niarchos");
  await expect(page.getByText("Should have products").first()).toBeVisible();
});
test("uses the phone's position", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 40.500612, longitude: -74.447433 });
  await page.goto("/");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Near you");
  await expect(page).toHaveURL(/at=40\.5006,-74\.4474/);
  await expect(page.getByText("You are at Rutgers New Brunswick")).toBeVisible();
});
test("says what to do when the position is refused", async ({ page }) => {
  await page.addInitScript(() => { navigator.geolocation.getCurrentPosition = (_, no) => no!({ code: 1 } as GeolocationPositionError); });
  await page.goto("/"); await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Search for a place instead" })).toBeVisible();
});
test("filters by what a person needs", async ({ page }) => {
  await page.goto(NY); await page.getByText("Filters", { exact: true }).click();
  await page.getByRole("button", { name: "All-gender" }).click();
  await expect(page).toHaveURL(/who=all/); await expect(page.getByRole("button", { name: "All-gender" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".stop").first()).toBeVisible();
  for (const t of await page.locator(".stop").allTextContents()) expect(t).toContain("All genders");
});
test("admits it when the shop search is down", async ({ page }) => { await page.goto("/?at=28.6315,77.2167&name=Delhi"); await expect(page.locator(".stop").first()).toBeVisible(); await expect(page.getByText(/shop search is not answering|Show shops/).first()).toBeVisible(); });
test("shows the last list without signal", async ({ page, context }) => {
  await page.goto(NY); await expect(page.locator(".stop").first()).toBeVisible();
  await context.route("**/api/v1/near*", (r) => r.abort());
  await page.reload(); await expect(page.getByText(/You are offline\. This is the list/)).toBeVisible(); await expect(page.getByRole("link", { name: /Stavros/ })).toBeVisible();
});

test("one tap is a report, a second tap corrects it, and it can be taken back", async ({ page, request }) => {
  const id = await fresh(request);
  await page.goto(`/p/${id}`);
  await expect(page.getByText("Nobody has checked").first()).toBeVisible();
  await pad(page).getByRole("button", { name: "Empty" }).click();
  await expect(page.getByText("Saved. Thank you.")).toBeVisible(); await expect(page.locator(".word")).toHaveText("Empty");
  await pad(page).getByRole("button", { name: "Stocked" }).click();
  await expect(page.locator(".word")).toHaveText("Stocked");
  await page.getByRole("group", { name: "Tampons" }).getByRole("button", { name: "Low" }).click();
  await expect(page.getByText("Pads stocked, tampons low").first()).toBeVisible();
  const { reports } = (await (await request.get(`/api/v1/places/${id}`)).json()) as { reports: object[] };
  expect(reports).toHaveLength(1);
  expect(Object.keys(reports[0]!).sort()).toEqual(["at", "id", "kind", "pads", "tampons"]);
  await page.getByRole("button", { name: "Undo" }).click(); await expect(page.locator(".word")).toHaveText("Nobody has checked");
});
test("keeps a report made without signal and sends it later", async ({ page, context, request }) => {
  const id = await fresh(request);
  await page.goto(`/r/${id}`); await context.setOffline(true);
  await pad(page).getByRole("button", { name: "Empty" }).click(); await expect(page.getByText(/No signal/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Your report was sent.")).toBeVisible();
  expect(((await (await request.get(`/api/v1/places/${id}`)).json()) as { look: { state: string } }).look.state).toBe("out");
});
test("speaks the visitor's language", async ({ browser, request, ip }) => {
  const id = await fresh(request), c = await browser.newContext({ locale: "ur-PK", extraHTTPHeaders: { "x-forwarded-for": ip } }), p = await c.newPage();
  await p.goto(`/r/${id}`); await expect(p.locator(".pad")).toHaveAttribute("dir", "rtl"); await expect(p.getByRole("button", { name: "خالی" }).first()).toBeVisible();
  await p.getByRole("link", { name: "বাংলা" }).click(); await expect(p.getByRole("heading", { name: "ডিসপেনসারে কী আছে?" })).toBeVisible(); await c.close();
});
test("adds a restroom to the map", async ({ page }) => {
  await page.goto("/add?at=12.97,77.59"); await page.getByLabel("Name").fill("Test library"); await page.getByLabel("Floor").fill("Floor 1");
  await page.getByRole("combobox", { name: "Pads" }).selectOption("ok"); await page.getByRole("button", { name: "Add it to the map" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test library"); await expect(page.locator(".word")).toHaveText("Stocked");
});

for (const path of ["/", NY, "/p/nyc-2fcfq4ekgq", "/r/nyc-2fcfq4ekgq", "/p/nyc-2fcfq4ekgq/sign", "/p/campus-ru-w251381216", "/add?at=12.97,77.59", "/campus", "/campus/new", "/campus/rutgers", "/campus/rutgers/board", "/guide", "/guide/when-to-get-help", "/rights", "/calendar", "/gap", "/gap/letter", "/about", "/developers"])
  for (const colorScheme of ["light", "dark"] as const)
    test(`${path} is accessible and fits, ${colorScheme}`, async ({ page }) => {
      const broken: string[] = []; page.on("pageerror", (e) => broken.push(String(e)));
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" }); await page.goto(path); await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      if (path === NY) await expect(page.locator(".stop").first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).exclude(".maplibregl-control-container").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); expect(broken).toEqual([]);
    });
