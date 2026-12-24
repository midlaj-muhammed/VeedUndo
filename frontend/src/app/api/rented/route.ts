import { NextRequest, NextResponse } from "next/server";
import { ownerRequest } from "@/lib/owner";

export async function POST(request: NextRequest) {
  const owner = await ownerRequest(request);
  if ("error" in owner) return owner.error;
  const { db, listing } = owner;

  // Rented listings are public, so a flagged one must be confirmed first
  if (listing.status !== "active" && listing.status !== "expired") {
    return NextResponse.json({ error: `A ${listing.status} listing cannot be marked` }, { status: 409 });
  }

  const { error } = await db
    .from("listings")
    .update({ status: "rented", rented_at: new Date().toISOString() })
    .eq("id", listing.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
