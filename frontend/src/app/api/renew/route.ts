import { NextRequest, NextResponse } from "next/server";
import { ownerRequest } from "@/lib/owner";
import { expiresAt } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const owner = await ownerRequest(request);
  if ("error" in owner) return owner.error;
  const { db, listing } = owner;

  if (listing.status !== "active" && listing.status !== "expired") {
    return NextResponse.json({ error: `A ${listing.status} listing cannot be renewed` }, { status: 409 });
  }

  const { error } = await db
    .from("listings")
    .update({ status: "active", renewed_at: new Date().toISOString(), expires_at: expiresAt(listing.listing_mode) })
    .eq("id", listing.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
