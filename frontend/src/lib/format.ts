import type { Listing, ListingWithLocation } from "@/lib/types";

const inr = (n: number) => n.toLocaleString("en-IN");

export const isMonthly = (l: Pick<Listing, "listing_mode" | "price">) => !(l.listing_mode === "sell" && l.price);

export function priceText(l: Pick<Listing, "listing_mode" | "price" | "rent_min" | "rent_max">) {
  if (!isMonthly(l)) return `₹${inr(l.price!)}`;
  return l.rent_min === l.rent_max ? `₹${inr(l.rent_min)}` : `₹${inr(l.rent_min)}–${inr(l.rent_max)}`;
}

export function placeText(l: { sub_districts?: ListingWithLocation["sub_districts"] | null }) {
  const area = l.sub_districts;
  if (!area) return "";
  return area.districts ? `${area.name}, ${area.districts.name}` : area.name;
}

/** A sold home is stored as "rented"; say what the poster meant. */
export function statusLabel(l: Pick<Listing, "status" | "listing_mode">) {
  if (l.status === "rented" && l.listing_mode === "sell") return "Sold";
  return l.status[0].toUpperCase() + l.status.slice(1);
}

/** Words safe to put inside a PostgREST or() filter and a to_tsquery string. */
export function searchTerms(raw: string) {
  return raw
    .split(/[\s,()&|!:*'"\\%<>]+/)
    .filter((t) => /[\p{L}\p{N}]/u.test(t));
}

/** wa.me number, or null. A leading + or 00 is a country code; otherwise an Indian mobile. */
export function waNumber(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const international = raw.trim().match(/^(\+|00)/);
  if (international) {
    const full = international[0] === "00" ? digits.slice(2) : digits;
    if (!full.startsWith("91") && full.length >= 10) return full;
  }
  return digits.length < 10 ? null : `91${digits.slice(-10)}`;
}
