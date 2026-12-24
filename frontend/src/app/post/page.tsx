"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import PostForm from "@/components/PostForm";

export default function PostListing() {
  // undefined while loading
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6 sm:py-10">
      <h1 className="mb-6">Post your home</h1>
      {session === undefined ? (
        <div className="skeleton h-64" />
      ) : session ? (
        <PostForm />
      ) : (
        <div className="card rise px-5 py-14 text-center">
          <p className="mb-5">Sign in to post a listing. It is free.</p>
          <Link href="/auth?next=/post" className="btn btn-primary btn-lg">Sign in</Link>
        </div>
      )}
    </main>
  );
}
