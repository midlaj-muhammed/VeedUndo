"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Camera, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { District, SubDistrict, HouseType, PosterType, Furnishing, ListingMode, PropertyCategory } from "@/lib/types";
import { HOUSE_TYPE_LABELS, FURNISHING_LABELS, CATEGORY_HOUSE_TYPES, RENT_HOUSE_TYPES, SELL_HOUSE_TYPES } from "@/lib/types";
import { expiresAt } from "@/lib/utils";
import Sheet from "@/components/Sheet";

const EMPTY = {
  districtId: "", subDistrictId: "", rentMin: "", rentMax: "", price: "", bedrooms: "", areaSqft: "", plotAreaAcres: "",
  roadFrontage: "", zoning: "", builtUpSqft: "", floorNumber: "", parking: "", description: "", phone: "", whatsapp: "",
};

const int = (v: string) => (v ? parseInt(v) : null);

export default function PostForm() {
  const [districts, setDistricts] = useState<District[]>([]);
  const [subDistricts, setSubDistricts] = useState<SubDistrict[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [listingMode, setListingMode] = useState<ListingMode>("rent");
  const [houseType, setHouseType] = useState<HouseType>("1bhk");
  const [furnishing, setFurnishing] = useState<Furnishing>("unfurnished");
  const [posterType, setPosterType] = useState<PosterType>("owner");
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showDupWarning, setShowDupWarning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false); // state updates too late to stop a double tap

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    supabase.from("districts").select("*").order("name").then(({ data }) => { if (data) setDistricts(data); });
  }, []);

  useEffect(() => {
    setForm((f) => ({ ...f, subDistrictId: "" }));
    if (!form.districtId) { setSubDistricts([]); return; }
    supabase.from("sub_districts").select("*").eq("district_id", form.districtId).order("name").then(({ data }) => { if (data) setSubDistricts(data); });
  }, [form.districtId]);

  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews]);

  function showImages(files: File[]) {
    setImages(files);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
  }

  const propertyCategory = (Object.entries(CATEGORY_HOUSE_TYPES).find(([, types]) => types.includes(houseType))?.[0] || "residential") as PropertyCategory;
  const residential = !["plot", "commercial"].includes(houseType);

  async function submit(skipDupCheck = false) {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setError("");
    setShowDupWarning(false);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in first.");
      if (listingMode === "rent" && Number(form.rentMax) < Number(form.rentMin)) throw new Error("Max rent must be at least min rent");

      if (!skipDupCheck && form.subDistrictId && listingMode === "rent") {
        const res = await fetch("/api/duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sub_district_id: form.subDistrictId, house_type: houseType, rent_min: parseInt(form.rentMin), rent_max: parseInt(form.rentMax) }),
        });
        const { matches } = await res.json();
        if (matches?.length > 0) { setShowDupWarning(true); return; }
      }

      let urls: string[] = [];
      if (images.length) {
        const { compressImage } = await import("@/lib/compress");
        const formData = new FormData();
        (await Promise.all(images.map(compressImage))).forEach((f) => formData.append("images", f));
        const res = await fetch("/api/upload", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, body: formData });
        if (!res.ok) throw new Error("Image upload failed");
        ({ urls } = await res.json());
      }

      const { error: insertError } = await supabase.from("listings").insert({
        sub_district_id: form.subDistrictId || null,
        listing_mode: listingMode,
        property_category: propertyCategory,
        rent_min: listingMode === "rent" ? parseInt(form.rentMin) : 0,
        rent_max: listingMode === "rent" ? parseInt(form.rentMax) : 0,
        price: listingMode === "sell" ? parseInt(form.price) : null,
        house_type: houseType,
        description: form.description || null,
        poster_type: posterType,
        poster_email: session.user.email,
        poster_phone: form.phone || null,
        poster_whatsapp: form.whatsapp || null,
        bedrooms: int(form.bedrooms),
        furnishing,
        area_sqft: int(form.areaSqft),
        plot_area_acres: form.plotAreaAcres ? parseFloat(form.plotAreaAcres) : null,
        road_frontage_ft: int(form.roadFrontage),
        zoning: form.zoning || null,
        built_up_sqft: int(form.builtUpSqft),
        floor_number: int(form.floorNumber),
        parking: form.parking || null,
        image_urls: urls,
        expires_at: expiresAt(listingMode),
      });
      if (insertError) throw insertError;
      setSuccess(true);
    } catch (err) {
      setError((err as { message?: string }).message || "Something went wrong");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="card rise px-5 py-14 text-center">
        <h2>Listing posted!</h2>
        <p className="mb-6 mt-2 text-soft">Your home is live now.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className="btn btn-primary">See my homes</Link>
          <Link href="/" className="btn">Browse</Link>
        </div>
      </div>
    );
  }

  const number = (key: keyof typeof EMPTY, label: string, placeholder: string, required = false) => (
    <label className="block">
      <span className="label">{label}</span>
      <input type="number" inputMode="numeric" min={0} step={key === "plotAreaAcres" ? "0.01" : 1} required={required} placeholder={placeholder} value={form[key]} onChange={set(key)} className="input" />
    </label>
  );
  const text = (key: keyof typeof EMPTY, label: string, placeholder: string, type = "text") => (
    <label className="block">
      <span className="label">{label}</span>
      <input type={type} maxLength={type === "tel" ? 15 : undefined} placeholder={placeholder} value={form[key]} onChange={set(key)} className="input" />
    </label>
  );

  return (
    <>
      <Sheet open={showDupWarning} onClose={() => setShowDupWarning(false)} title="Similar listing found">
        <p className="mb-5 text-soft">A similar listing already exists in this area. Is this a different home?</p>
        <div className="flex gap-3">
          <button type="button" className="btn flex-1" onClick={() => setShowDupWarning(false)}>Cancel</button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => submit(true)}>Yes, post anyway</button>
        </div>
      </Sheet>

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-6">
        <fieldset>
          <legend className="label">Photos (up to 3, optional)</legend>
          <div className="flex gap-3">
            {previews.map((src, i) => (
              <div key={src} className="rise relative size-24 overflow-hidden rounded-lg border border-line">
                <img src={src} alt="" className="size-full object-cover" />
                <button type="button" aria-label={`Remove photo ${i + 1}`} className="absolute right-0 top-0 flex size-11 items-start justify-end p-1" onClick={() => showImages(images.filter((_, x) => x !== i))}>
                  <span className="rounded-md bg-black/70 p-1 text-white"><X className="size-4" /></span>
                </button>
              </div>
            ))}
            {images.length < 3 && (
              <button type="button" onClick={() => fileRef.current?.click()} className="flex size-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-soft text-xs font-semibold text-soft transition-colors hover:border-accent hover:text-accent">
                <Camera className="size-6" /> Add photo
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
            onChange={(e) => { showImages([...images, ...Array.from(e.target.files || [])].slice(0, 3)); e.target.value = ""; }} />
        </fieldset>

        <div className="seg" role="group" aria-label="I want to">
          {([["rent", "Rent out"], ["sell", "Sell"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={listingMode === value} onClick={() => { setListingMode(value); setHouseType(value === "rent" ? "1bhk" : "apartment"); }}>{label}</button>
          ))}
        </div>

        <fieldset>
          <legend className="label">Type of property</legend>
          <div className="flex flex-wrap gap-2">
            {(listingMode === "rent" ? RENT_HOUSE_TYPES : SELL_HOUSE_TYPES).map((type) => (
              <button key={type} type="button" className="chip" aria-pressed={houseType === type} onClick={() => setHouseType(type)}>{HOUSE_TYPE_LABELS[type]}</button>
            ))}
          </div>
        </fieldset>

        {listingMode === "rent" ? (
          <div className="grid grid-cols-2 gap-3">
            {number("rentMin", "Min rent (₹)", "8000", true)}
            {number("rentMax", "Max rent (₹)", "9000", true)}
          </div>
        ) : (
          number("price", "Asking price (₹)", "4500000", true)
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">District</span>
            <select required aria-label="District" className="input" value={form.districtId} onChange={set("districtId")}>
              <option value="">Choose a district</option>
              {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Area</span>
            <select aria-label="Area" className="input" value={form.subDistrictId} onChange={set("subDistrictId")} disabled={!form.districtId}>
              <option value="">{form.districtId ? "Choose an area (optional)" : "Choose a district first"}</option>
              {subDistricts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {text("whatsapp", "WhatsApp", "9876543210", "tel")}
          {text("phone", "Phone", "9876543210", "tel")}
        </div>

        <div>
          <span className="label">Posting as</span>
          <div className="seg" role="group" aria-label="Posting as">
            {([["owner", "Owner"], ["broker", "Broker"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={posterType === value} onClick={() => setPosterType(value)}>{label}</button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="label">Description</span>
          <textarea rows={3} maxLength={2000} placeholder="Parking available, near the bus stop..." value={form.description} onChange={set("description")} className="input" />
        </label>

        <details className="card px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">More details (optional)</summary>
          <div className="space-y-4 pb-4">
            {residential && (
              <>
                {number("bedrooms", "Bedrooms", "2")}
                <label className="block">
                  <span className="label">Furnishing</span>
                  <select aria-label="Furnishing" className="input" value={furnishing} onChange={(e) => setFurnishing(e.target.value as Furnishing)}>
                    {Object.entries(FURNISHING_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </>
            )}
            {number("areaSqft", "Area (sq ft)", "1200")}
            {propertyCategory === "land" && (
              <>
                {number("plotAreaAcres", "Plot area (acres)", "2.5")}
                {number("roadFrontage", "Road frontage (ft)", "80")}
                {text("zoning", "Zoning / land use", "Residential, agricultural...")}
              </>
            )}
            {propertyCategory === "commercial" && (
              <>
                {number("builtUpSqft", "Built-up area (sq ft)", "2000")}
                {number("floorNumber", "Floor", "2")}
                {text("parking", "Parking", "2 covered spots")}
              </>
            )}
          </div>
        </details>

        {error && <p role="alert" className="note text-danger">{error}</p>}
        <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">{submitting ? "Posting..." : "Post listing"}</button>
      </form>
    </>
  );
}
