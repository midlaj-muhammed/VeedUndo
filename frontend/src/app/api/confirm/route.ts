import { NextRequest, NextResponse } from "next/server";
import { ownerRequest } from "@/lib/owner";
import { expiresAt } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const owner = await ownerRequest(request);
  if ("error" in owner) return owner.error;
  const { db, listing } = owner;

  if (listing.status !== "flagged") {
    return NextResponse.json({ error: "Listing is not flagged" }, { status: 409 });
  }

  // Clear old reports, or the next single report would hide the listing again
  const { error: flagError } = await db.from("listing_flags").delete().eq("listing_id", listing.id);
  if (flagError) return NextResponse.json({ error: flagError.message }, { status: 500 });

  const { error } = await db
    .from("listings")
    .update({ status: "active", flag_count: 0, renewed_at: new Date().toISOString(), expires_at: expiresAt(listing.listing_mode) })
    .eq("id", listing.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
