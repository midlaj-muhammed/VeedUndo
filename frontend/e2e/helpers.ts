import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

export const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

export async function districts() {
  const { data } = await admin.from("sub_districts").select("id, name, district_id, districts(name)").order("name");
  return data as unknown as { id: string; name: string; district_id: string; districts: { name: string } }[];
}

export const wipe = () => admin.from("listings").delete().not("id", "is", null).throwOnError();

export async function seedListing(overrides: Record<string, unknown> = {}) {
  const [area] = await districts();
  const { data } = await admin
    .from("listings")
    .insert({
      sub_district_id: area.id,
      listing_mode: "rent",
      property_category: "residential",
      house_type: "2bhk",
      poster_type: "owner",
      rent_min: 7000,
      rent_max: 9000,
      poster_email: "a@x.com",
      poster_phone: "9000000001",
      poster_whatsapp: "+91 98765 43210",
      image_urls: [],
      status: "active",
      expires_at: new Date(Date.now() + 10 * 864e5).toISOString(),
      ...overrides,
    })
    .select("id")
    .single()
    .throwOnError();
  return data!.id as string;
}

export async function signIn(page: Page, email: string, path = "/auth") {
  await page.goto(path);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password1");
  await page.getByRole("main").getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/auth"));
}

/** No sideways scroll, and every control in <main> is tall enough to tap. */
export async function expectFitsPhone(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main a, main input, main select, main textarea, main summary")]
      .filter((el) => !el.closest("p, li") && !el.hasAttribute("data-stretched") && !(el as HTMLInputElement).hidden && el.checkVisibility())
      .filter((el) => el.getBoundingClientRect().height < 43.5)
      .map((el) => `${el.tagName} "${el.textContent?.trim() || el.getAttribute("aria-label")}"`),
  );
  expect(small).toEqual([]);
}
