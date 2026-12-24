"use client";

import { memo, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { BadgeCheck, Heart, House, Share2 } from "lucide-react";
import type { ListingWithLocation } from "@/lib/types";
import { HOUSE_TYPE_LABELS } from "@/lib/types";
import { isMonthly, placeText, priceText, statusLabel } from "@/lib/format";
import { timeAgo, shareListing } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

export function ListingCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2 p-4">
        <div className="skeleton h-8 w-36" />
        <div className="skeleton h-4 w-48" />
        <div className="skeleton h-4 w-full" />
      </div>
    </div>
  );
}

export const gridClass = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

function SaveButton({ listingId }: { listingId: string }) {
  const [saved, setSaved] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [popped, setPopped] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id;
      if (!uid) return;
      setUserId(uid);
      supabase.from("saved_listings").select("id").eq("user_id", uid).eq("listing_id", listingId).maybeSingle().then(({ data }) => {
        if (data) setSaved(true);
      });
    });
  }, [listingId]);

  async function toggle() {
    if (!userId) {
      window.location.href = `/auth?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return;
    }
    const { error } = saved
      ? await supabase.from("saved_listings").delete().eq("user_id", userId).eq("listing_id", listingId)
      : await supabase.from("saved_listings").insert({ user_id: userId, listing_id: listingId });
    if (error) return;
    setSaved(!saved);
    setPopped(!saved);
  }

  return (
    <button type="button" onClick={toggle} className="icon-btn bg-surface/95 hover:bg-surface" aria-pressed={saved} aria-label={saved ? "Unsave listing" : "Save listing"}>
      <Heart key={String(saved)} className={`size-5 ${popped ? "pop" : ""} ${saved ? "fill-accent text-accent" : ""}`} />
    </button>
  );
}

export default memo(function ListingCard({ listing, index = 0 }: { listing: ListingWithLocation; index?: number }) {
  const unavailable = listing.status === "rented" || listing.status === "sold";
  const houseType = HOUSE_TYPE_LABELS[listing.house_type] || listing.house_type;
  const place = placeText(listing);

  return (
    <article className="card card-lift rise group relative overflow-hidden" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <div className="relative aspect-[4/3] overflow-hidden bg-wash">
        {listing.image_urls?.[0] ? (
          <Image src={listing.image_urls[0]} alt={`${houseType} in ${place}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-cover transition-transform duration-[350ms] group-hover:scale-[1.04] ${unavailable ? "grayscale" : ""}`} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-sm text-soft">
            <House className="size-10" aria-hidden="true" /> No photo
          </div>
        )}
        {unavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-neutral-900">{statusLabel(listing)}</span>
          </div>
        )}
      </div>
      <div className="p-4">
        <p className="price text-[1.7rem] leading-tight">
          {priceText(listing)}
          {isMonthly(listing) && <span className="font-sans text-sm font-medium text-soft"> /month</span>}
        </p>
        <h3 className="mt-1 text-sm text-soft">
          {/* Stretched link: the whole card opens the listing */}
          <Link href={`/listing/${listing.id}`} data-stretched className="after:absolute after:inset-0">
            {houseType}
            {listing.bedrooms ? ` · ${listing.bedrooms} Bed` : ""}
            {place ? ` · ${place}` : ""}
          </Link>
        </h3>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[0.8125rem] text-soft">
          <span className="flex gap-2 text-ink">
            <span className="badge">{listing.poster_type === "owner" ? "Owner" : "Broker"}</span>
            {listing.verified_owner && <span className="badge text-ok"><BadgeCheck className="size-3.5" /> Verified</span>}
          </span>
          <span>Posted {timeAgo(listing.created_at)}</span>
        </div>
      </div>
      <div className="absolute right-2.5 top-2.5 z-10 flex gap-2">
        <SaveButton listingId={listing.id} />
        <button type="button" onClick={() => shareListing(listing)} className="icon-btn bg-surface/95 hover:bg-surface" aria-label="Share listing">
          <Share2 className="size-5" />
        </button>
      </div>
    </article>
  );
});
