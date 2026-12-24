import { NextRequest, NextResponse } from "next/server";
import { ownerRequest } from "@/lib/owner";

export async function POST(request: NextRequest) {
  const owner = await ownerRequest(request);
  if ("error" in owner) return owner.error;
  const { db, listing } = owner;

  const { error } = await db.from("listings").delete().eq("id", listing.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
