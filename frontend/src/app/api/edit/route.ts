import { NextRequest, NextResponse } from "next/server";
import { ownerRequest } from "@/lib/owner";
import { HOUSE_TYPE_LABELS } from "@/lib/types";

const HOUSE_TYPES = Object.keys(HOUSE_TYPE_LABELS);

export async function POST(req: NextRequest) {
  const owner = await ownerRequest(req);
  if ("error" in owner) return owner.error;
  const { db, listing, body } = owner;
  const { rent_min, rent_max, price, house_type, description, poster_phone, poster_whatsapp, bedrooms, furnishing, area_sqft, plot_area_acres, road_frontage_ft, zoning, built_up_sqft, floor_number, parking } = body;

  // Validate editable fields
  const update: Record<string, unknown> = {};

  if (rent_min !== undefined) {
    const v = Number(rent_min);
    if (isNaN(v) || v < 0) return NextResponse.json({ error: "rent_min must be a non-negative number" }, { status: 400 });
    update.rent_min = v;
  }
  if (rent_max !== undefined) {
    const v = Number(rent_max);
    if (isNaN(v) || v < 0) return NextResponse.json({ error: "rent_max must be a non-negative number" }, { status: 400 });
    update.rent_max = v;
  }
  if (house_type !== undefined) {
    if (!HOUSE_TYPES.includes(house_type)) {
      return NextResponse.json({ error: `house_type must be one of: ${HOUSE_TYPES.join(", ")}` }, { status: 400 });
    }
    update.house_type = house_type;
  }
  if (description !== undefined) {
    if (typeof description !== "string" || description.length > 2000) {
      return NextResponse.json({ error: "description must be a string under 2000 characters" }, { status: 400 });
    }
    update.description = description;
  }
  if (poster_phone !== undefined) {
    if (typeof poster_phone !== "string" || poster_phone.length > 15) {
      return NextResponse.json({ error: "poster_phone must be a string under 15 characters" }, { status: 400 });
    }
    update.poster_phone = poster_phone;
  }
  if (poster_whatsapp !== undefined) {
    if (typeof poster_whatsapp !== "string" || poster_whatsapp.length > 15) {
      return NextResponse.json({ error: "poster_whatsapp must be a string under 15 characters" }, { status: 400 });
    }
    update.poster_whatsapp = poster_whatsapp;
  }
  if (price !== undefined) {
    update.price = price === null ? null : Number(price);
  }
  if (bedrooms !== undefined) {
    update.bedrooms = bedrooms === null ? null : Number(bedrooms);
  }
  if (furnishing !== undefined) {
    update.furnishing = furnishing;
  }
  if (area_sqft !== undefined) {
    update.area_sqft = area_sqft === null ? null : Number(area_sqft);
  }
  if (plot_area_acres !== undefined) {
    update.plot_area_acres = plot_area_acres === null ? null : Number(plot_area_acres);
  }
  if (road_frontage_ft !== undefined) {
    update.road_frontage_ft = road_frontage_ft === null ? null : Number(road_frontage_ft);
  }
  if (zoning !== undefined) {
    update.zoning = zoning;
  }
  if (built_up_sqft !== undefined) {
    update.built_up_sqft = built_up_sqft === null ? null : Number(built_up_sqft);
  }
  if (floor_number !== undefined) {
    update.floor_number = floor_number === null ? null : Number(floor_number);
  }
  if (parking !== undefined) {
    update.parking = parking;
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const { error: updateErr } = await db.from("listings").update(update).eq("id", listing.id);

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
