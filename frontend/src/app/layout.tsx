import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Newsreader } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme-provider";
import { Logo } from "@/components/Logo";
import Navbar from "@/components/Navbar";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap", style: ["normal", "italic"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: {
    default: "Buy, Sell & Rent Properties in Kerala | VeedUndo",
    template: "%s | VeedUndo",
  },
  description:
    "Kerala's complete property marketplace. Buy, sell, or rent houses, apartments, plots, and commercial spaces directly from owners.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Buy, Sell & Rent Properties in Kerala | VeedUndo",
    description: "Kerala's complete property marketplace. Buy, sell, or rent houses, apartments, plots, and commercial spaces directly from owners.",
    url: "https://veedundo.com",
    siteName: "VeedUndo",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buy, Sell & Rent Properties in Kerala | VeedUndo",
    description: "Kerala's complete property marketplace. Buy, sell, or rent houses, apartments, plots, and commercial spaces directly from owners.",
  },
  metadataBase: new URL("https://veedundo.com"),
};

// Script to set theme before paint (no flash)
const themeScript = `
  (function() {
    try {
      var t = localStorage.getItem('veedundo-theme');
      if (t === 'dark') document.documentElement.classList.add('dark');
    } catch(e) {}
  })();
`;

const footerLinks = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${newsreader.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        <ThemeProvider>
          <Navbar />
          {children}
          {/* Bottom padding clears the fixed bar on phones */}
          <footer className="mt-auto border-t border-line pb-24 sm:pb-6">
            <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Logo />
                <p className="text-sm text-soft">Homes to rent and buy across Kerala.</p>
              </div>
              <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
                {footerLinks.map((l) => (
                  <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-sm text-soft hover:text-ink">{l.label}</Link>
                ))}
              </nav>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
