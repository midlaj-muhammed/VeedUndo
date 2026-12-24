// Characterization tests: these pass on the old UI and must keep passing on the new one.
import { test, expect } from "@playwright/test";
import { seedListing, signIn, wipe, admin } from "./helpers";

let id: string;
test.beforeEach(async () => {
  await wipe();
  id = await seedListing();
});

test("browse shows a listing with its price", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("₹7,000").first()).toBeVisible();
});

test("signed-out listing offers sign-in, hides contacts", async ({ page }) => {
  await page.goto(`/listing/${id}`);
  await expect(page.locator(`a[href*="next=/listing/${id}"]`)).toBeVisible();
  await expect(page.getByText("9000000001")).toHaveCount(0);
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
});

test("sign-in returns to the listing and shows the phone", async ({ page }) => {
  await signIn(page, "b@x.com", `/auth?next=/listing/${id}`);
  await expect(page).toHaveURL(new RegExp(`/listing/${id}`));
  await expect(page.locator('a[href="tel:9000000001"]')).toBeVisible();
});

test("owner renews and marks rented from My listings", async ({ page }) => {
  await signIn(page, "a@x.com");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Renew" }).click();
  await expect(page.getByText(/renewed/i)).toBeVisible();
  await page.getByRole("button", { name: "Rented", exact: true }).click();
  await expect.poll(async () => (await admin.from("listings").select("status").eq("id", id).single()).data?.status).toBe("rented");
});
