"use client";

import { useState, useEffect, useRef } from "react";
import { LocateFixed, Search, SlidersHorizontal } from "lucide-react";
import type { District, SubDistrict, PropertyCategory } from "@/lib/types";
import { HOUSE_TYPE_LABELS, PROPERTY_CATEGORY_LABELS, CATEGORY_HOUSE_TYPES } from "@/lib/types";
import Sheet from "@/components/Sheet";
import { supabase } from "@/lib/supabase";

export interface Filters {
  listingMode: string;
  propertyCategory: string;
  districtId: string;
  subDistrictId: string;
  rentRange: string;
  priceRange: string;
  houseType: string;
  posterType: string;
  source: string;
  search: string;
  sort: string;
}

export const EMPTY_FILTERS: Filters = {
  listingMode: "", propertyCategory: "", districtId: "", subDistrictId: "", rentRange: "",
  priceRange: "", houseType: "", posterType: "", source: "", search: "", sort: "",
};

interface Props {
  districts: District[];
  filters: Filters;
  onChange: (f: Filters) => void;
}

const RENT_RANGES = [
  { value: "0-5000", label: "Under ₹5K" },
  { value: "5000-10000", label: "₹5K–10K" },
  { value: "10000-20000", label: "₹10K–20K" },
  { value: "20000-999999", label: "Above ₹20K" },
];

const PRICE_RANGES = [
  { value: "0-1000000", label: "Under ₹10L" },
  { value: "1000000-2500000", label: "₹10L–25L" },
  { value: "2500000-5000000", label: "₹25L–50L" },
  { value: "5000000-10000000", label: "₹50L–1Cr" },
  { value: "10000000-25000000", label: "₹1Cr–2.5Cr" },
  { value: "25000000-999999999", label: "₹2.5Cr+" },
];

type Option = { value: string; label: string };

function Segments({ label, value, options, onPick }: { label: string; value: string; options: Option[]; onPick: (v: string) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onPick(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

function Select({ label, value, options, onPick, disabled }: { label: string; value: string; options: Option[]; onPick: (v: string) => void; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select aria-label={label} className="input" value={value} disabled={disabled} onChange={(e) => onPick(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export default function BrowseFilters({ districts, filters, onChange }: Props) {
  const [subDistricts, setSubDistricts] = useState<SubDistrict[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!filters.districtId) { setSubDistricts([]); return; }
    supabase.from("sub_districts").select("*").eq("district_id", filters.districtId).order("name").then(({ data }) => { if (data) setSubDistricts(data); });
  }, [filters.districtId]);

  // The location callback runs later, so it must read the filters as they are then
  const latest = useRef(filters);
  latest.current = filters;
  const update = (patch: Partial<Filters>) => onChange({ ...latest.current, ...patch });

  function nearMe() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
          const data = await res.json();
          const county = data.address?.county || data.address?.state_district || "";
          const match = districts.find((d) => county.toLowerCase().includes(d.name.toLowerCase()));
          if (match) update({ districtId: match.id, subDistrictId: "" });
        } catch {}
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 10000 }
    );
  }

  function clearAll() {
    onChange({ ...EMPTY_FILTERS, listingMode: filters.listingMode, districtId: filters.districtId });
  }

  async function saveSearch() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { alert("Please sign in to save searches."); return; }
    const label = prompt("Name this search:");
    if (!label) return;
    const { error } = await supabase.from("saved_searches").insert({ user_id: session.user.id, label, filters });
    alert(error ? "Could not save this search." : "Search saved!");
  }

  const count = [filters.subDistrictId, filters.propertyCategory, filters.houseType, filters.rentRange, filters.priceRange, filters.posterType, filters.source, filters.sort].filter(Boolean).length;
  const types = filters.propertyCategory
    ? CATEGORY_HOUSE_TYPES[filters.propertyCategory as PropertyCategory] || []
    : (Object.keys(HOUSE_TYPE_LABELS) as (keyof typeof HOUSE_TYPE_LABELS)[]);

  return (
    <div className="mb-6 flex flex-wrap gap-2">
      <Segments label="Rent or sale" value={filters.listingMode}
        options={[{ value: "", label: "All" }, { value: "rent", label: "Rent" }, { value: "sell", label: "Sale" }]}
        onPick={(listingMode) => update({ listingMode, propertyCategory: "", houseType: "", rentRange: "", priceRange: "" })} />
      <button type="button" className="btn max-sm:ml-auto" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="size-4" /> Filters{count > 0 ? ` (${count})` : ""}
      </button>
      <label className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1">
        <span className="sr-only">Search listings</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-soft" aria-hidden="true" />
        <input type="search" className="input pl-9" placeholder="Search features, e.g. parking" value={filters.search} onChange={(e) => update({ search: e.target.value })} />
      </label>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filters">
        <div className="space-y-4">
          <div>
            <Select label="Area" value={filters.subDistrictId} disabled={!filters.districtId}
              options={[{ value: "", label: filters.districtId ? "All areas" : "Choose a district first" }, ...subDistricts.map((s) => ({ value: s.id, label: s.name }))]}
              onPick={(subDistrictId) => update({ subDistrictId })} />
            <button type="button" className="text-link gap-2 text-sm" onClick={nearMe} disabled={locating}>
              <LocateFixed className="size-4" /> {locating ? "Locating..." : "Use my location"}
            </button>
          </div>
          <Select label="Category" value={filters.propertyCategory}
            options={[{ value: "", label: "Any category" }, ...(Object.entries(PROPERTY_CATEGORY_LABELS).map(([value, label]) => ({ value, label })))]}
            onPick={(propertyCategory) => update({ propertyCategory, houseType: "" })} />
          <Select label="Type" value={filters.houseType}
            options={[{ value: "", label: "Any type" }, ...types.map((value) => ({ value, label: HOUSE_TYPE_LABELS[value] }))]}
            onPick={(houseType) => update({ houseType })} />
          {filters.listingMode === "sell" ? (
            <Select label="Price" value={filters.priceRange} options={[{ value: "", label: "Any price" }, ...PRICE_RANGES]} onPick={(priceRange) => update({ priceRange })} />
          ) : (
            <Select label="Rent per month" value={filters.rentRange} options={[{ value: "", label: "Any rent" }, ...RENT_RANGES]} onPick={(rentRange) => update({ rentRange })} />
          )}
          <div>
            <span className="label">Posted by</span>
            <Segments label="Posted by" value={filters.posterType}
              options={[{ value: "", label: "Anyone" }, { value: "owner", label: "Owner" }, { value: "broker", label: "Broker" }]}
              onPick={(posterType) => update({ posterType })} />
          </div>
          <div>
            <span className="label">Source</span>
            <Segments label="Source" value={filters.source}
              options={[{ value: "", label: "All" }, { value: "user", label: "Posted here" }, { value: "scraped", label: "Other sites" }]}
              onPick={(source) => update({ source })} />
          </div>
          <Select label="Sort" value={filters.sort}
            options={[{ value: "", label: "Newest" }, { value: "price_asc", label: "Price: low to high" }, { value: "price_desc", label: "Price: high to low" }]}
            onPick={(sort) => update({ sort })} />
          <div className="flex gap-4">
            <button type="button" className="text-link text-sm" onClick={saveSearch}>Save search</button>
            <button type="button" className="text-link text-sm text-danger" onClick={clearAll}>Clear all</button>
          </div>
          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => setOpen(false)}>Show homes</button>
        </div>
      </Sheet>
    </div>
  );
}
