import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = 3417;
// Tests write to their own database, and the outside address search is pointed at nothing.
process.env.E2E_DB ??= `file:${join(mkdtempSync(join(tmpdir(), "hermap-")), "live.db")}`;
export default defineConfig({
  testDir: "e2e", fullyParallel: true, workers: process.env.CI ? 2 : 4, retries: 0, timeout: 30_000, reporter: "line",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }, { name: "phone", use: { ...devices["Pixel 7"] } }],
  webServer: { command: `npx next start -p ${port}`, port, reuseExistingServer: false, env: { LIVE_DB: process.env.E2E_DB, NOMINATIM_URL: "http://127.0.0.1:9", SIGN_SECRET: "only-for-tests", SITE_URL: "" } },
});
