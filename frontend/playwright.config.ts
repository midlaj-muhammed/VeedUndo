import { defineConfig } from "@playwright/test";

// Run through e2e/up.sh (npm run e2e), which provides the database and the test env.
if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("http://127.0.0.1")) {
  throw new Error("Use `npm run e2e`: tests must never run against a real Supabase project.");
}

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:3111", channel: "chrome", viewport: { width: 360, height: 800 }, hasTouch: true },
  webServer: { command: "npm run build && npx next start -p 3111", url: "http://127.0.0.1:3111", timeout: 300_000, reuseExistingServer: false },
});
