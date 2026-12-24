"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { supabase } from "@/lib/supabase";
import ListingCard, { ListingCardSkeleton, gridClass } from "@/components/ListingCard";
import { LISTING_COLUMNS, type ListingWithLocation } from "@/lib/types";

export default function SavedPage() {
  const [listings, setListings] = useState<ListingWithLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/auth?next=/saved"); return; }

      const { data: saves } = await supabase.from("saved_listings").select("listing_id").eq("user_id", user.id);
      if (!saves?.length) { setLoading(false); return; }

      const { data } = await supabase.from("listings").select(`${LISTING_COLUMNS}, sub_districts(*, districts(*))`).in("id", saves.map((s) => s.listing_id));
      setListings((data as unknown as ListingWithLocation[]) || []);
      setLoading(false);
    })();
  }, [router]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-6 sm:py-10">
      <h1 className="mb-5">Saved homes</h1>
      {loading ? (
        <div className={gridClass}>{[1, 2, 3].map((i) => <ListingCardSkeleton key={i} />)}</div>
      ) : listings.length === 0 ? (
        <div className="card rise px-5 py-14 text-center">
          <Heart className="mx-auto mb-3 size-10 text-soft" aria-hidden="true" />
          <h2>Nothing saved yet</h2>
          <p className="mb-5 mt-1 text-sm text-soft">Tap the heart on any home to keep it here.</p>
          <Link href="/" className="btn btn-primary">Browse homes</Link>
        </div>
      ) : (
        <div className={gridClass}>{listings.map((l, i) => <ListingCard key={l.id} listing={l} index={i} />)}</div>
      )}
    </main>
  );
}
