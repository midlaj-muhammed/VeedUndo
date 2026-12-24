import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { ListingMode, ListingStatus } from "@/lib/types";

const fail = (error: string, status: number) => ({ error: NextResponse.json({ error }, { status }) });

/**
 * Verifies the caller's token and that they own `body.listing_id`.
 * `db` uses the service role (users have no update/delete grant), so write only to `listing.id`.
 */
export async function ownerRequest(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) return fail("Server misconfigured", 500);

  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return fail("Unauthorized", 401);
  const { data: { user }, error: authError } = await createClient(url, anonKey).auth.getUser(token);
  if (authError || !user?.email) return fail("Unauthorized", 401);

  const body = await request.json().catch(() => null);
  if (typeof body?.listing_id !== "string") return fail("listing_id required", 400);

  const db = createClient(url, serviceKey);
  const { data: listing, error } = await db
    .from("listings")
    .select("id, status, listing_mode")
    .eq("id", body.listing_id)
    .eq("poster_email", user.email)
    .maybeSingle<{ id: string; status: ListingStatus; listing_mode: ListingMode }>();
  if (error) return fail("Could not load listing", 500);
  if (!listing) return fail("Listing not found", 404);

  return { db, listing, body: body as Record<string, any> };
}
