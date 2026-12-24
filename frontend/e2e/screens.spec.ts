import { test, expect, type Page } from "@playwright/test";
import { admin, districts, expectFitsPhone, seedListing, signIn, wipe } from "./helpers";

test.beforeEach(async () => {
  await wipe();
  await admin.from("saved_searches").delete().not("id", "is", null).throwOnError();
});

const count = async () => (await admin.from("listings").select("id")).data!.length;
const status = async (id: string) => (await admin.from("listings").select("status").eq("id", id).single()).data?.status;

/** WCAG contrast of an element's text against the first opaque background behind it. */
const contrast = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const lum = (c: string) => {
      const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
        const s = Number(v) / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let node: Element | null = el;
    while (node && getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)") node = node.parentElement;
    const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(node ?? document.body).backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });

test.describe("shell", () => {
  test("text meets 4.5:1 in both themes", async ({ page }) => {
    for (const theme of ["light", "dark"]) {
      await page.addInitScript((t) => localStorage.setItem("veedundo-theme", t), theme);
      await page.goto("/");
      await expect(page.getByRole("main").getByText("No homes")).toBeVisible();
      for (const sel of ["main h1", "main .text-soft", "main .btn-primary"]) {
        expect(await contrast(page, sel), `${theme} ${sel}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("flat full-width top bar and a four-item bottom bar", async ({ page }) => {
    await page.goto("/");
    const bar = page.locator("header").first();
    expect(await bar.boundingBox()).toMatchObject({ x: 0, y: 0, width: 360 });
    expect(await bar.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("0px");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Home", "Post", "My homes", "Account"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  });

  test("reduced motion turns animation off", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seedListing();
    await page.goto("/");
    const card = page.locator("main article").first();
    expect(parseFloat(await card.evaluate((el) => getComputedStyle(el).animationDuration))).toBeLessThan(0.001);
  });
});

test.describe("home", () => {
  test("punctuation in search never errors", async ({ page }) => {
    await seedListing({ description: "near bus stand" });
    await page.goto("/");
    await page.getByPlaceholder(/search/i).fill("2bhk, near bus (furnished) & parking: \"100%\" <->");
    await expect(page.getByText("No homes")).toBeVisible();
    await expect(page.getByText("Failed to load listings.")).toHaveCount(0);
    await page.getByPlaceholder(/search/i).fill("(near) & bus,");
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(1);
  });

  test("district and filters narrow results", async ({ page }) => {
    const [area] = await districts();
    const other = (await districts()).find((d) => d.district_id !== area.district_id)!;
    await seedListing();
    await page.goto("/");
    await page.getByLabel("District").selectOption({ label: other.districts.name });
    await expect(page.getByText("No homes")).toBeVisible();
    await page.getByLabel("District").selectOption({ label: area.districts.name });
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(1);
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("button", { name: "Broker" }).click();
    await sheet.getByRole("button", { name: "Show homes" }).click();
    await expect(page.getByText("No homes")).toBeVisible();
  });

  test("a saved-search link applies its filters", async ({ page }) => {
    const [area] = await districts();
    const other = (await districts()).find((d) => d.district_id !== area.district_id)!;
    await seedListing();
    await page.goto(`/?districtId=${other.district_id}`);
    await expect(page.getByText("No homes")).toBeVisible();
    await expect(page.getByLabel("District")).toHaveValue(other.district_id);
  });

  test("long description and huge price fit a phone", async ({ page }) => {
    const id = await seedListing({ listing_mode: "sell", price: 999999999, description: "x".repeat(2000) });
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(1);
    await expectFitsPhone(page);
    await page.goto(`/listing/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectFitsPhone(page);
  });

  test("signed-out heart goes to sign-in and remembers the place", async ({ page }) => {
    await seedListing();
    await page.goto("/?posterType=owner");
    await page.getByRole("button", { name: "Save listing" }).click();
    await expect(page).toHaveURL(/\/auth\?next=%2F%3FposterType%3Downer/);
  });
});

test.describe("listing", () => {
  test("signed out: one Sign in to contact, always in view", async ({ page }) => {
    const id = await seedListing({ description: "long\n".repeat(80) });
    await page.goto(`/listing/${id}`);
    const link = page.getByRole("link", { name: "Sign in to contact" });
    await expect(link).toHaveCount(1);
    await page.mouse.wheel(0, 4000);
    await expect(link).toBeInViewport();
  });

  test("signed in: WhatsApp and Call stay in view", async ({ page }) => {
    const id = await seedListing();
    await signIn(page, "b@x.com", `/auth?next=/listing/${id}`);
    await expect(page.locator('a[href="https://wa.me/919876543210"]')).toBeInViewport();
    await expect(page.locator('a[href="tel:9000000001"]')).toBeInViewport();
    await expectFitsPhone(page);
  });

  test("a rented sale listing reads Sold", async ({ page }) => {
    const id = await seedListing({ listing_mode: "sell", price: 4500000 });
    await admin.from("listings").update({ status: "rented", rented_at: new Date().toISOString() }).eq("id", id).throwOnError();
    await page.goto(`/listing/${id}`);
    await expect(page.getByText("Sold", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Rented", { exact: true })).toHaveCount(0);
  });
});

test.describe("post", () => {
  async function fill(page: Page, min = "8000", max = "9000") {
    const [area] = await districts();
    await signIn(page, "b@x.com", "/auth?next=/post");
    await page.getByLabel("District").selectOption({ label: area.districts.name });
    await page.getByLabel("Min rent (₹)").fill(min);
    await page.getByLabel("Max rent (₹)").fill(max);
  }
  const submit = (page: Page) => page.getByRole("button", { name: "Post listing" });

  test("posts without a photo and uploads nothing", async ({ page }) => {
    let uploads = 0;
    await page.route("**/api/upload", (r) => { uploads++; return r.abort(); });
    await fill(page);
    await expectFitsPhone(page);
    await submit(page).click();
    await expect(page.getByText("Listing posted!")).toBeVisible();
    expect(uploads).toBe(0);
    expect(await count()).toBe(1);
  });

  test("posts with a photo", async ({ page }) => {
    await page.route("**/api/upload", (r) => r.fulfill({ json: { urls: [] } }));
    await fill(page);
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpMIQAAAABJRU5ErkJggg==", "base64");
    await page.locator('input[type="file"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("button", { name: "Remove photo 1" })).toBeVisible();
    await submit(page).click();
    await expect(page.getByText("Listing posted!")).toBeVisible();
  });

  test("max rent below min is refused", async ({ page }) => {
    await fill(page, "9000", "8000");
    await submit(page).click();
    await expect(page.getByText("Max rent must be at least min rent")).toBeVisible();
    expect(await count()).toBe(0);
  });

  test("a double tap creates one listing", async ({ page }) => {
    await fill(page);
    await submit(page).dblclick();
    await expect(page.getByText("Listing posted!")).toBeVisible();
    expect(await count()).toBe(1);
  });

  test("signed out: sign-in returns to /post", async ({ page }) => {
    await page.goto("/post");
    await page.getByRole("main").getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/auth\?next=\/post/);
  });
});

test.describe("my listings", () => {
  async function open(page: Page) {
    await signIn(page, "a@x.com");
    await page.goto("/dashboard");
  }

  test("days left with one-tap Renew and Rented", async ({ page }) => {
    await seedListing();
    await open(page);
    await expect(page.getByText("10 days left")).toBeVisible();
    await expect(page.getByRole("button", { name: "Renew" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Rented", exact: true })).toBeVisible();
    await expectFitsPhone(page);
  });

  test("a sale price can be edited, then the home marked Sold", async ({ page }) => {
    const id = await seedListing({ listing_mode: "sell", price: 4500000, rent_min: 0, rent_max: 0 });
    await open(page);
    await page.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit listing" });
    await dialog.getByLabel("Price (₹)").fill("5000000");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("₹50,00,000")).toBeVisible();
    await page.getByRole("button", { name: "Sold", exact: true }).click();
    await expect.poll(() => status(id)).toBe("rented");
    await expect(page.getByRole("article").getByText("Sold", { exact: true })).toBeVisible();
  });

  test("delete asks first", async ({ page }) => {
    await seedListing();
    await open(page);
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("button", { name: "Delete" }).click();
    expect(await count()).toBe(1);
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete" }).click();
    await expect.poll(count).toBe(0);
  });

  test("saved searches sit in the page and open filtered results", async ({ page }) => {
    await admin.from("saved_searches").insert({ user_id: "00000000-0000-0000-0000-0000000000aa", label: "Brokers only", filters: { posterType: "broker" } }).throwOnError();
    await seedListing();
    await open(page);
    await page.getByRole("main").getByRole("link", { name: "Brokers only" }).click();
    await expect(page.getByText("No homes")).toBeVisible();
  });
});

test.describe("sign-in and other pages", () => {
  test("sign-up without a session says Check your email", async ({ page }) => {
    await page.route("**/auth/v1/signup*", (r) => r.fulfill({ json: { id: "x", email: "c@x.com", aud: "authenticated" } }));
    await page.goto("/auth");
    await page.getByRole("button", { name: "Sign up" }).click();
    await page.getByLabel("Full name").fill("C");
    await page.getByLabel("Email").fill("c@x.com");
    await page.getByLabel("Password", { exact: true }).fill("password1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/check your email/i)).toBeVisible();
  });

  test("forgot password confirms the request", async ({ page }) => {
    await page.route("**/auth/v1/recover*", (r) => r.fulfill({ json: {} }));
    await page.goto("/auth");
    await page.getByLabel("Email").fill("c@x.com");
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(page.getByText("If that email has an account, we sent a link")).toBeVisible();
  });

  test("?next=//evil.com stays on the site", async ({ page }) => {
    await signIn(page, "b@x.com", "/auth?next=//evil.com");
    await expect(page).toHaveURL(/127\.0\.0\.1:3111\/dashboard/);
  });

  test("every static and account route fits a phone", async ({ page }) => {
    for (const path of ["/about", "/contact", "/privacy", "/terms", "/auth", "/no-such-page"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsPhone(page);
    }
    await signIn(page, "b@x.com");
    for (const path of ["/account", "/saved"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsPhone(page);
    }
  });
});

test.describe("review findings", () => {
  async function open(page: Page) {
    await signIn(page, "a@x.com");
    await page.goto("/dashboard");
  }

  test("an edit error shows inside the dialog", async ({ page }) => {
    await seedListing();
    await open(page);
    await page.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit listing" });
    await dialog.getByLabel("Min rent (₹)").fill("9999");
    await dialog.getByLabel("Max rent (₹)").fill("5000");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Max rent must be at least min rent");
  });

  test("a blank rent cannot be saved", async ({ page }) => {
    const id = await seedListing();
    await open(page);
    await page.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit listing" });
    await expect(dialog.getByLabel("Min rent (₹)")).toHaveAttribute("required", "");
    await dialog.getByLabel("Min rent (₹)").fill("");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeVisible();
    expect((await admin.from("listings").select("rent_min").eq("id", id).single()).data?.rent_min).toBe(7000);
  });

  test("an expired home is not a link to a 404", async ({ page }) => {
    const id = await seedListing();
    await admin.from("listings").update({ status: "expired" }).eq("id", id).throwOnError();
    await open(page);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.locator(`main a[href="/listing/${id}"]`)).toHaveCount(0);
  });

  test("recently viewed survives a remembered district", async ({ page }) => {
    const [area] = await districts();
    const id = await seedListing();
    await page.goto(`/listing/${id}`);
    await expect(page.getByRole("link", { name: "Sign in to contact" })).toBeVisible(); // the visit is recorded by now
    await page.evaluate((d) => localStorage.setItem("veedundo-district", d), area.district_id);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Recently viewed" })).toBeVisible();
  });

  test("filters chosen on screen survive the trip to sign-in", async ({ page }) => {
    await seedListing();
    await page.goto("/");
    await page.getByRole("button", { name: "Rent", exact: true }).click();
    await expect(page).toHaveURL(/listingMode=rent/);
    await page.getByRole("button", { name: "Save listing" }).click();
    await expect(page).toHaveURL(/\/auth\?next=%2F%3FlistingMode%3Drent/);
  });

  test("home loads when storage is blocked", async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => { throw new Error("blocked"); };
      Storage.prototype.setItem = () => { throw new Error("blocked"); };
    });
    await seedListing();
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(1);
  });

  test("a listing from another site still offers Call once signed in", async ({ page }) => {
    const id = await seedListing({ source: "scraped", source_url: "https://example.com/x" });
    await signIn(page, "b@x.com", `/auth?next=/listing/${id}`);
    await expect(page.getByRole("link", { name: "Contact on MagicBricks" })).toBeVisible();
    await expect(page.locator('a[href="tel:9000000001"]')).toBeVisible();
  });
});
