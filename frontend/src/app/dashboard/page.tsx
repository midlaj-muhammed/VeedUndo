"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { House } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Listing, ListingWithLocation } from "@/lib/types";
import { HOUSE_TYPE_LABELS, FURNISHING_LABELS } from "@/lib/types";
import { isMonthly, placeText, priceText, statusLabel } from "@/lib/format";
import { daysLeft } from "@/lib/utils";
import type { Session } from "@supabase/supabase-js";
import Sheet from "@/components/Sheet";

type Mine = Listing & { sub_districts: ListingWithLocation["sub_districts"] | null };
type SavedSearch = { id: string; label: string; filters: Record<string, string> };

const toForm = (l: Mine) => ({
  rent_min: String(l.rent_min), rent_max: String(l.rent_max), price: String(l.price || ""), description: l.description || "",
  poster_phone: l.poster_phone || "", poster_whatsapp: l.poster_whatsapp || "", bedrooms: String(l.bedrooms || ""),
  furnishing: l.furnishing || "unfurnished", area_sqft: String(l.area_sqft || ""),
});

function Row({ href, children }: { href: string | null; children: React.ReactNode }) {
  return href ? <Link href={href} className="flex min-h-11 gap-4">{children}</Link> : <div className="flex gap-4">{children}</div>;
}

export default function Dashboard() {
  const [listings, setListings] = useState<Mine[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [editing, setEditing] = useState<Mine | null>(null);
  const [form, setForm] = useState<ReturnType<typeof toForm> | null>(null);
  const [saving, setSaving] = useState(false);
  // Shown inside the sheet: the page toast sits behind a modal dialog
  const [editError, setEditError] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) return setLoading(false);
      loadListings();
      supabase.from("saved_searches").select("id, label, filters").eq("user_id", data.session.user.id).order("created_at", { ascending: false })
        .then(({ data }) => setSavedSearches((data as SavedSearch[]) || []));
    });
  }, []);

  async function loadListings() {
    // RPC, not a table query: it includes hidden statuses and the private contact columns
    const { data, error: err } = await supabase.rpc("my_listings").select("*, sub_districts(*, districts(*))").order("created_at", { ascending: false });
    if (err) setError("Failed to load listings.");
    setListings((data as unknown as Mine[]) || []);
    setLoading(false);
  }

  function showFeedback(msg: string) { setFeedback(msg); setTimeout(() => setFeedback(""), 3000); }

  /** POST to an owner API route, then reload. */
  async function act(route: string, body: object, done: string, fail = showFeedback) {
    if (!session) return false;
    const res = await fetch(`/api/${route}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) {
      fail((await res?.json().catch(() => null))?.error || "Something went wrong");
      return false;
    }
    showFeedback(done);
    loadListings();
    return true;
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !form) return;
    const sale = editing.listing_mode === "sell";
    if (!sale && Number(form.rent_max) < Number(form.rent_min)) return setEditError("Max rent must be at least min rent");
    setEditError("");
    setSaving(true);
    const ok = await act("edit", {
      listing_id: editing.id,
      ...(sale ? { price: form.price ? Number(form.price) : null } : { rent_min: Number(form.rent_min), rent_max: Number(form.rent_max) }),
      description: form.description,
      poster_phone: form.poster_phone,
      poster_whatsapp: form.poster_whatsapp,
      bedrooms: form.bedrooms ? Number(form.bedrooms) : null,
      area_sqft: form.area_sqft ? Number(form.area_sqft) : null,
      ...(editing.property_category === "residential" ? { furnishing: form.furnishing } : {}),
    }, "Listing updated!", setEditError);
    setSaving(false);
    if (ok) setEditing(null);
  }

  async function remove(id: string) {
    if (confirm("Delete this listing? This cannot be undone.")) await act("delete", { listing_id: id }, "Listing deleted.");
  }

  async function deleteSavedSearch(id: string) {
    const { error: err } = await supabase.from("saved_searches").delete().eq("id", id);
    if (!err) setSavedSearches((prev) => prev.filter((s) => s.id !== id));
  }

  if (loading) return <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-6"><div className="skeleton h-40" /></main>;
  if (!session) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center">
        <h1>My homes</h1>
        <p className="text-soft">Sign in to view your listings.</p>
        <Link href="/auth" className="btn btn-primary btn-lg">Sign in</Link>
      </main>
    );
  }

  const statuses = ["All", ...new Set(listings.map(statusLabel))];
  const shown = listings.filter((l) => statusFilter === "All" || !statuses.includes(statusFilter) || statusLabel(l) === statusFilter);
  const field = (key: keyof ReturnType<typeof toForm>, label: string, type = "number", required = type === "number" && /^(price|rent_)/.test(key)) => (
    <label className="block">
      <span className="label">{label}</span>
      <input type={type} min={0} required={required} maxLength={type === "tel" ? 15 : undefined} className="input" value={form?.[key] ?? ""} onChange={(e) => setForm((f) => f && { ...f, [key]: e.target.value })} />
    </label>
  );

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-6 sm:py-10">
      <h1 className="mb-5">My homes</h1>
      {statuses.length > 2 && (
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {statuses.map((s) => (
            <button key={s} type="button" className="chip shrink-0" aria-pressed={statusFilter === s} onClick={() => setStatusFilter(s)}>
              {s} ({s === "All" ? listings.length : listings.filter((l) => statusLabel(l) === s).length})
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="note mb-4 text-danger">{error}</p>}
      {feedback && <p role="status" className="note rise fixed inset-x-5 bottom-20 z-50 mx-auto max-w-sm text-center font-semibold shadow-lg sm:bottom-6">{feedback}</p>}

      {listings.length === 0 ? (
        <div className="card rise px-5 py-14 text-center">
          <h2>No homes yet</h2>
          <p className="mb-5 mt-1 text-sm text-soft">Post one in under a minute.</p>
          <Link href="/post" className="btn btn-primary">Post your home</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {shown.map((l, i) => {
            const open = l.status === "active" || l.status === "expired";
            const days = daysLeft(l.expires_at);
            return (
              <article key={l.id} className="card rise p-4" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <Row href={l.status === "active" || l.status === "rented" ? `/listing/${l.id}` : null}>
                  {l.image_urls?.[0] ? (
                    <img src={l.image_urls[0]} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-wash text-soft"><House className="size-7" aria-hidden="true" /></span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="price block text-xl leading-tight sm:text-2xl">{priceText(l)}{isMonthly(l) && <span className="font-sans text-sm font-medium text-soft"> /month</span>}</span>
                    <span className="block text-sm text-soft">{HOUSE_TYPE_LABELS[l.house_type] || l.house_type}{placeText(l) ? ` · ${placeText(l)}` : ""}</span>
                    <span className="badge mt-2">{statusLabel(l)}</span>
                  </span>
                </Row>
                {l.status === "active" && <p className={`mt-3 text-lg font-bold ${days <= 3 ? "text-danger" : "text-ink"}`}>{days} day{days === 1 ? "" : "s"} left</p>}
                {l.status === "expired" && <p className="mt-3 font-bold text-danger">Expired. Renew to show it again.</p>}
                {l.status === "flagged" && (
                  <div className="note mt-3">
                    <p className="mb-2">Hidden because people reported it as unavailable.</p>
                    <button type="button" className="btn btn-primary w-full" onClick={() => act("confirm", { listing_id: l.id }, "Listing confirmed!")}>Confirm it is still available</button>
                  </div>
                )}
                {open && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" className="btn" onClick={() => act("renew", { listing_id: l.id }, "Listing renewed!")}>Renew</button>
                    <button type="button" className="btn btn-primary" onClick={() => act("rented", { listing_id: l.id }, l.listing_mode === "sell" ? "Marked as sold!" : "Marked as rented!")}>
                      {l.listing_mode === "sell" ? "Sold" : "Rented"}
                    </button>
                  </div>
                )}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" className="btn" onClick={() => { setEditing(l); setForm(toForm(l)); setEditError(""); }}>Edit</button>
                  <button type="button" className="btn btn-destructive" onClick={() => remove(l.id)}>Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {savedSearches.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3">Saved searches</h2>
          <ul className="card divide-y divide-line">
            {savedSearches.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4">
                <Link href={`/?${new URLSearchParams(Object.entries(s.filters).filter(([, v]) => v))}`} className="flex min-h-12 flex-1 items-center font-semibold hover:text-accent">{s.label}</Link>
                <button type="button" onClick={() => deleteSavedSearch(s.id)} className="min-h-11 text-sm text-soft hover:text-danger">Remove</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Edit listing">
        {editing && (
          <form onSubmit={saveEdit} className="space-y-4">
            {editing.listing_mode === "sell" ? field("price", "Price (₹)") : (
              <div className="grid grid-cols-2 gap-3">{field("rent_min", "Min rent (₹)")}{field("rent_max", "Max rent (₹)")}</div>
            )}
            <label className="block">
              <span className="label">Description</span>
              <textarea rows={3} maxLength={2000} className="input" value={form?.description ?? ""} onChange={(e) => setForm((f) => f && { ...f, description: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-3">{field("bedrooms", "Bedrooms")}{field("area_sqft", "Area (sq ft)")}</div>
            {editing.property_category === "residential" && (
              <label className="block">
                <span className="label">Furnishing</span>
                <select aria-label="Furnishing" className="input" value={form?.furnishing} onChange={(e) => setForm((f) => f && { ...f, furnishing: e.target.value as keyof typeof FURNISHING_LABELS })}>
                  {Object.entries(FURNISHING_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">{field("poster_whatsapp", "WhatsApp", "tel")}{field("poster_phone", "Phone", "tel")}</div>
            {editError && <p role="alert" className="note text-danger">{editError}</p>}
            <div className="flex gap-3 pt-2">
              <button type="button" className="btn btn-lg flex-1" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" disabled={saving} className="btn btn-primary btn-lg flex-1">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        )}
      </Sheet>
    </main>
  );
}
