"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/auth?next=/account"); return; }
      setUser(user);
      const { count } = await supabase.from("saved_listings").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      setSavedCount(count || 0);
    })();
  }, [router]);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErr(""); setPwMsg("");
    if (newPassword !== confirmPassword) return setPwErr("Passwords don't match.");
    setPwLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwLoading(false);
    if (error) setPwErr(error.message);
    else { setPwMsg("Password updated."); setNewPassword(""); setConfirmPassword(""); }
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  if (!user) return <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6"><div className="skeleton h-40" /></main>;

  const links = [
    { href: "/saved", label: `Saved homes (${savedCount})` },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
  ];

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6 sm:py-10">
      <h1 className="mb-5">My account</h1>

      <div className="card rise p-5">
        <p className="text-lg font-bold">{user.user_metadata?.full_name || "User"}</p>
        <p className="text-sm text-soft">{user.email}</p>
        <span className="badge mt-2">{user.user_metadata?.role === "agent" ? "Agent" : "Renter"}</span>
      </div>

      <ul className="card mt-4 divide-y divide-line">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-13 items-center justify-between px-5 font-semibold hover:text-accent">
              {l.label} <ChevronRight className="size-4 text-soft" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      <div className="card mt-4 p-5">
        <h2>Change password</h2>
        <p className="mb-4 mt-1 text-sm text-soft">Changing your password signs out your other devices.</p>
        {pwErr && <p role="alert" className="note mb-4 text-danger">{pwErr}</p>}
        {pwMsg && <p role="status" className="note mb-4 text-ok">{pwMsg}</p>}
        <form onSubmit={changePassword} className="flex flex-col gap-4">
          <label className="block">
            <span className="label">New password</span>
            <input type="password" required minLength={6} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" />
          </label>
          <label className="block">
            <span className="label">Confirm new password</span>
            <input type="password" required autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input" />
          </label>
          <button type="submit" disabled={pwLoading} className="btn btn-primary self-start">{pwLoading ? "Updating..." : "Update password"}</button>
        </form>
      </div>

      <button type="button" onClick={signOut} className="btn btn-lg mt-4 w-full">Log out</button>
    </main>
  );
}
