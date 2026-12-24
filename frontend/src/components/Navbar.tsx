"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Heart, House, LayoutList, SquarePlus, User } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";
import { supabase } from "@/lib/supabase";

const links = [
  { href: "/", label: "Browse" },
  { href: "/post", label: "Post" },
  { href: "/dashboard", label: "My homes" },
];

/** Flat, full-width bars. Lives in the layout so the underline can slide between pages. */
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  const isDetail = pathname.startsWith("/listing/");
  const account = signedIn ? "/account" : "/auth";
  const active = links.findIndex((l) => l.href === pathname);
  const tabs = [
    { href: "/", label: "Home", Icon: House },
    { href: "/post", label: "Post", Icon: SquarePlus },
    { href: "/dashboard", label: "My homes", Icon: LayoutList },
    { href: account, label: "Account", Icon: User },
  ];
  const activeTab = tabs.findIndex((t) => t.href === pathname);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-3 sm:px-5">
          <div className="flex items-center gap-1">
            {isDetail && (
              <button type="button" aria-label="Back" className="icon-btn" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
                <ArrowLeft className="size-5" />
              </button>
            )}
            <Logo className="min-h-11 px-2" />
          </div>

          <nav aria-label="Main" className="relative hidden h-full sm:flex">
            {links.map((l, i) => (
              <Link key={l.href} href={l.href} aria-current={i === active ? "page" : undefined}
                className={`flex w-28 items-center justify-center text-sm font-semibold transition-colors ${i === active ? "text-ink" : "text-soft hover:text-ink"}`}>
                {l.label}
              </Link>
            ))}
            <span aria-hidden="true" className="absolute -bottom-px left-0 h-0.5 w-28 bg-accent transition-[translate,opacity] duration-[250ms] ease-[cubic-bezier(.2,.8,.2,1)]"
              style={{ translate: `${Math.max(active, 0) * 100}%`, opacity: active < 0 ? 0 : 1 }} />
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <Link href="/saved" aria-label="Saved homes" className="icon-btn"><Heart className="size-5" /></Link>
            <Link href={account} className="btn max-sm:hidden">
              <User className="size-4" aria-hidden="true" /> {signedIn ? "Account" : "Sign in"}
            </Link>
          </div>
        </div>
      </header>

      {/* The listing page puts its contact bar here instead */}
      {!isDetail && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden">
          <span aria-hidden="true" className="absolute -top-px left-0 h-0.5 w-1/4 bg-accent transition-[translate,opacity] duration-[250ms] ease-[cubic-bezier(.2,.8,.2,1)]"
            style={{ translate: `${Math.max(activeTab, 0) * 100}%`, opacity: activeTab < 0 ? 0 : 1 }} />
          {tabs.map(({ href, label, Icon }, i) => (
            <Link key={label} href={href} aria-current={i === activeTab ? "page" : undefined}
              className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${i === activeTab ? "text-accent" : "text-soft"}`}>
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
