"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, ChevronLeft, ChevronRight, ExternalLink, Mail, MessageCircle, Phone, Share2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { ListingWithLocation } from "@/lib/types";
import { HOUSE_TYPE_LABELS, LISTING_MODE_LABELS, FURNISHING_LABELS } from "@/lib/types";
import { isMonthly, placeText, priceText, statusLabel, waNumber } from "@/lib/format";
import { timeAgo, shareListing, addRecentlyViewed } from "@/lib/utils";
import ImageLightbox from "@/components/ImageLightbox";

type Contact = { email?: string; phone?: string | null; whatsapp?: string | null };

function Photos({ images, alt, grey }: { images: string[]; alt: string; grey: boolean }) {
  const [current, setCurrent] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const move = (by: number) => strip.current?.scrollBy({ left: by * strip.current.clientWidth, behavior: "smooth" });

  return (
    <div className="relative -mx-5 sm:mx-0">
      <div ref={strip} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] sm:rounded-xl"
        onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {images.map((url, i) => (
          <button key={url} type="button" onClick={() => setZoomed(true)} aria-label={`Enlarge photo ${i + 1}`} className="relative aspect-[4/3] w-full shrink-0 snap-center bg-wash sm:aspect-video">
            <Image src={url} alt={alt} fill priority={i === 0} sizes="(max-width: 768px) 100vw, 768px" className={`object-cover ${grey ? "grayscale" : ""}`} />
          </button>
        ))}
      </div>
      {images.length > 1 && ([[-1, "Previous photo", ChevronLeft, "left-3"], [1, "Next photo", ChevronRight, "right-3"]] as const).map(([by, label, Icon, side]) => (
        <button key={label} type="button" aria-label={label} onClick={() => move(by)} className={`icon-btn absolute top-1/2 -translate-y-1/2 bg-surface/95 max-sm:hidden ${side}`}><Icon className="size-5" /></button>
      ))}
      {images.length > 1 && <span className="absolute bottom-3 right-3 rounded-md bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">{current + 1} / {images.length}</span>}
      {zoomed && <ImageLightbox images={images} alt={alt} initialIndex={current} onClose={() => setZoomed(false)} />}
    </div>
  );
}

/** Fixed at the bottom: how to reach the poster. */
function ContactBar({ listing }: { listing: ListingWithLocation }) {
  // undefined while loading, null when signed out
  const [contact, setContact] = useState<Contact | null | undefined>(undefined);
  const external = listing.source === "scraped" ? listing.source_url : null;

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setContact(null);
      const { data: rows } = await supabase.rpc("listing_contact", { p_listing_id: listing.id });
      setContact(rows?.[0] ?? {});
    });
  }, [listing.id]);

  const wa = contact?.whatsapp ? waNumber(contact.whatsapp) : null;

  let actions;
  if (external) {
    actions = (
      <>
        <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg flex-1"><ExternalLink className="size-5" /> Contact on MagicBricks</a>
        {contact?.phone && <a href={`tel:${contact.phone}`} className="btn btn-lg"><Phone className="size-5" /> Call</a>}
      </>
    );
  } else if (contact === undefined) {
    actions = <div className="skeleton h-[52px] flex-1" />;
  } else if (contact === null) {
    actions = <Link href={`/auth?next=/listing/${listing.id}`} className="btn btn-primary btn-lg flex-1">Sign in to contact</Link>;
  } else {
    actions = (
      <>
        {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn btn-lg flex-1 border-[#15803d] bg-[#15803d] text-white"><MessageCircle className="size-5" /> WhatsApp</a>}
        {contact.phone && <a href={`tel:${contact.phone}`} className={`btn btn-lg flex-1 ${wa ? "" : "btn-primary"}`}><Phone className="size-5" /> Call</a>}
        {!wa && !contact.phone && contact.email && <a href={`mailto:${contact.email}`} className="btn btn-primary btn-lg flex-1"><Mail className="size-5" /> Email</a>}
        {!wa && !contact.phone && !contact.email && <p className="flex-1 self-center text-sm text-soft">No contact details on this listing.</p>}
      </>
    );
  }

  return (
    <div data-contact-bar className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-3xl gap-2 p-3">{actions}</div>
    </div>
  );
}

export default function ListingDetailClient({ initialListing: listing }: { initialListing: ListingWithLocation | null }) {
  const [flagging, setFlagging] = useState(false);
  const [flagged, setFlagged] = useState(false);

  useEffect(() => {
    if (listing?.id) addRecentlyViewed(listing.id);
  }, [listing?.id]);

  if (!listing) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-16">
        <h1>Listing not found</h1>
        <Link href="/" className="text-link">Back to browse</Link>
      </main>
    );
  }

  const unavailable = listing.status === "rented" || listing.status === "sold";
  const houseType = HOUSE_TYPE_LABELS[listing.house_type] || listing.house_type;
  const place = placeText(listing);
  const facts = [
    ["Bedrooms", listing.bedrooms],
    ["Area", listing.area_sqft && `${listing.area_sqft} sqft`],
    ["Furnishing", listing.furnishing && listing.property_category === "residential" && FURNISHING_LABELS[listing.furnishing]],
    ["Plot area", listing.plot_area_acres && `${listing.plot_area_acres} acres`],
    ["Road frontage", listing.road_frontage_ft && `${listing.road_frontage_ft} ft`],
    ["Zoning", listing.zoning],
    ["Built-up area", listing.built_up_sqft && `${listing.built_up_sqft} sqft`],
    ["Floor", listing.floor_number],
    ["Parking", listing.parking],
  ].filter(([, value]) => value || value === 0);

  async function handleFlag() {
    setFlagging(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { window.location.href = `/auth?next=/listing/${listing!.id}`; return; }
    const { error } = await supabase.from("listing_flags").insert({ listing_id: listing!.id, flagger_email: session.user.email });
    if (!error) setFlagged(true);
    setFlagging(false);
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-28 sm:pt-6">
      {listing.image_urls?.length > 0 && <Photos images={listing.image_urls} alt={`${houseType} in ${place}`} grey={unavailable} />}

      <div className="rise pt-5">
        <h1 className="price">
          {priceText(listing)}
          {isMonthly(listing) && <span className="font-sans text-base font-medium text-soft"> /month</span>}
        </h1>
        <p className="mt-1 text-soft">{houseType}{place ? ` · ${place}` : ""}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-soft">
          <span className="badge text-ink">{LISTING_MODE_LABELS[listing.listing_mode || "rent"]}</span>
          <span className="badge text-ink">{listing.poster_type === "owner" ? "Owner" : "Broker"}</span>
          {listing.verified_owner && <span className="badge text-ok"><BadgeCheck className="size-3.5" /> Verified</span>}
          <span>Posted {timeAgo(listing.created_at)}</span>
        </div>
      </div>

      {unavailable && (
        <div className="note mt-5">
          <p className="font-bold">{statusLabel(listing)}</p>
          <p className="text-soft">The poster has marked this property as no longer available.</p>
        </div>
      )}

      {facts.length > 0 && (
        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
          {facts.map(([name, value]) => (
            <div key={String(name)} className="bg-surface px-4 py-3 last:odd:col-span-2 sm:last:odd:col-span-1">
              <dt className="text-xs font-semibold text-soft">{name}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {listing.description && (
        <section className="mt-6">
          <h2 className="mb-2">About this place</h2>
          <p className="whitespace-pre-wrap leading-relaxed text-soft">{listing.description}</p>
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <button type="button" className="btn" onClick={() => shareListing(listing)}><Share2 className="size-4" /> Share</button>
        {!unavailable && (flagged ? (
          <p className="text-sm text-soft">Thanks for reporting.</p>
        ) : (
          <button type="button" onClick={handleFlag} disabled={flagging} className="min-h-11 text-sm text-soft underline hover:text-danger">
            {flagging ? "Reporting..." : "No longer available?"}
          </button>
        ))}
      </div>

      {!unavailable && <ContactBar listing={listing} />}
    </main>
  );
}
