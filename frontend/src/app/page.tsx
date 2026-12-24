"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MapPin, SearchX } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LISTING_COLUMNS, type ListingWithLocation, type District } from "@/lib/types";
import { searchTerms } from "@/lib/format";
import { getRecentlyViewed } from "@/lib/utils";
import BrowseFilters, { EMPTY_FILTERS, type Filters } from "@/components/BrowseFilters";
import ListingCard, { ListingCardSkeleton, gridClass } from "@/components/ListingCard";

const PAGE_SIZE = 20;
const DISTRICT_KEY = "veedundo-district";

// Storage can be blocked; the district is only a convenience
const rememberedDistrict = () => { try { return localStorage.getItem(DISTRICT_KEY) || ""; } catch { return ""; } };
const rememberDistrict = (id: string) => { try { localStorage.setItem(DISTRICT_KEY, id); } catch {} };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "VeedUndo",
  url: "https://veedundo.com",
  description: "Kerala's complete property marketplace. Buy, sell, or rent houses, apartments, plots, and commercial spaces directly from owners.",
  potentialAction: {
    "@type": "SearchAction",
    target: "https://veedundo.com/?q={search_term_string}",
    "query-input": "required name=search_term_string",
  },
};

function Browse() {
  const params = useSearchParams();
  const [listings, setListings] = useState<ListingWithLocation[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [recentListings, setRecentListings] = useState<ListingWithLocation[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  // null until the URL and the remembered district have been read
  const [filters, setFilters] = useState<Filters | null>(null);
  const request = useRef(0);
  const written = useRef<string | null>(null); // the query string this page last put in the URL

  useEffect(() => {
    if (params.toString() === written.current) return;
    written.current = params.toString();
    const fromUrl = Object.fromEntries([...params].filter(([key]) => key in EMPTY_FILTERS));
    const districtId = Object.keys(fromUrl).length ? "" : rememberedDistrict();
    setFilters({ ...EMPTY_FILTERS, districtId, ...fromUrl });
  }, [params]);

  useEffect(() => {
    supabase.from("districts").select("*").order("name").then(({ data }) => { if (data) setDistricts(data); });
    const recentIds = getRecentlyViewed();
    if (recentIds.length > 0) {
      supabase.from("listings").select(`${LISTING_COLUMNS}, sub_districts!inner(*, districts!inner(*))`).in("id", recentIds).eq("status", "active").then(({ data }) => {
        if (data) setRecentListings(recentIds.map((id) => data.find((l) => (l as unknown as ListingWithLocation).id === id)).filter(Boolean) as unknown as ListingWithLocation[]);
      });
    }
  }, []);

  useEffect(() => {
    if (!filters) return;
    setLoading(true);
    setError("");
    fetchListings(filters, 0);
  }, [filters]);

  async function fetchListings(f: Filters, offset: number) {
    const current = ++request.current;
    const cutoffISO = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    let query = supabase.from("listings").select(`${LISTING_COLUMNS}, sub_districts!inner(*, districts!inner(*))`).or(`status.eq.active,and(status.eq.rented,rented_at.gte.${cutoffISO})`);
    if (f.listingMode) query = query.eq("listing_mode", f.listingMode);
    if (f.propertyCategory) query = query.eq("property_category", f.propertyCategory);
    if (f.subDistrictId) query = query.eq("sub_district_id", f.subDistrictId);
    else if (f.districtId) query = query.eq("sub_districts.district_id", f.districtId);
    if (f.source === "scraped") query = query.eq("source", "scraped");
    else if (f.source === "user") query = query.is("source", null);
    if (f.houseType) query = query.eq("house_type", f.houseType);
    if (f.posterType) query = query.eq("poster_type", f.posterType);
    if (f.rentRange) { const [min, max] = f.rentRange.split("-").map(Number); query = query.gte("rent_max", min).lte("rent_min", max); }
    if (f.priceRange) { const [min, max] = f.priceRange.split("-").map(Number); query = query.gte("price", min).lte("price", max); }
    const terms = searchTerms(f.search);
    if (terms.length) query = query.or(`description_tsv.fts.${terms.map((t) => `${t}:*`).join(" & ")},description.ilike.%${terms.join(" ")}%`);
    const byPrice = f.sort.startsWith("price");
    query = query.order(byPrice ? "price" : "created_at", { ascending: f.sort === "price_asc", nullsFirst: byPrice ? false : undefined });
    const { data, error: err } = await query.range(offset, offset + PAGE_SIZE - 1);
    if (current !== request.current) return; // a newer search has started
    if (err) { console.error("Supabase query error:", err.message, err.details, err.hint); setError("Failed to load listings."); setListings([]); setHasMore(false); }
    else {
      const rows = (data as unknown as ListingWithLocation[]) || [];
      setListings(offset === 0 ? rows : (prev) => [...prev, ...rows]);
      setHasMore(rows.length === PAGE_SIZE);
    }
    setLoading(false);
    setLoadingMore(false);
  }

  function change(next: Filters) {
    if (next.districtId !== filters?.districtId) {
      next = { ...next, subDistrictId: "" };
      rememberDistrict(next.districtId);
    }
    setFilters(next);
    // Keep the URL in step so sign-in, reload and share return to the same results
    const query = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
    written.current = query;
    window.history.replaceState(null, "", query ? `?${query}` : "/");
  }

  const f = filters ?? EMPTY_FILTERS;
  const district = districts.find((d) => d.id === f.districtId);
  const filtered = Object.entries(f).some(([key, value]) => key !== "sort" && key !== "districtId" && value);

  return (
    <main id="listings" className="mx-auto w-full max-w-5xl flex-1 px-5 py-6 sm:py-10">
      <h1>Homes {district ? `in ${district.name}` : "across Kerala"}</h1>
      <label className="mb-4 mt-3 flex items-center gap-2 sm:max-w-xs">
        <MapPin className="size-5 shrink-0 text-accent" aria-hidden="true" />
        <span className="sr-only">District</span>
        <select aria-label="District" className="input font-semibold" value={f.districtId} onChange={(e) => change({ ...f, districtId: e.target.value })}>
          <option value="">All districts</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>

      <BrowseFilters districts={districts} filters={f} onChange={change} />

      {loading ? (
        <div className={gridClass}>{Array.from({ length: 6 }).map((_, i) => <ListingCardSkeleton key={i} />)}</div>
      ) : error ? (
        <div className="py-16 text-center">
          <p className="text-danger">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="text-link">Try again</button>
        </div>
      ) : listings.length === 0 ? (
        <div className="card rise px-5 py-14 text-center">
          <SearchX className="mx-auto mb-3 size-10 text-soft" aria-hidden="true" />
          <h2>No homes here yet</h2>
          <p className="mb-5 mt-1 text-sm text-soft">Try another district or fewer filters.</p>
          <Link href="/post" className="btn btn-primary">Post your home</Link>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-soft">{listings.length} home{listings.length !== 1 ? "s" : ""}{hasMore ? " shown" : ""}</p>
          <div className={gridClass}>{listings.map((l, i) => <ListingCard key={l.id} listing={l} index={i} />)}</div>
          {hasMore && (
            <div className="mt-8 flex justify-center">
              <button type="button" className="btn" disabled={loadingMore} onClick={() => { setLoadingMore(true); fetchListings(f, listings.length); }}>
                {loadingMore ? "Loading..." : "Load more"}
              </button>
            </div>
          )}
        </>
      )}

      {recentListings.length > 0 && !filtered && (
        <section className="mt-12">
          <h2 className="mb-4">Recently viewed</h2>
          <div className={gridClass}>{recentListings.map((l, i) => <ListingCard key={l.id} listing={l} index={i} />)}</div>
        </section>
      )}
    </main>
  );
}

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Suspense fallback={<main className="mx-auto w-full max-w-5xl flex-1 px-5 py-6"><h1>Homes across Kerala</h1></main>}>
        <Browse />
      </Suspense>
    </>
  );
}
