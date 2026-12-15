import type { Metadata } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { Sidebar } from "@/components/Sidebar";
import { site } from "@/content/site";
import "./globals.css";

/* Fallback when DejaVu Sans Mono isn't installed locally (see tokens.css). */
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={plexMono.variable}>
      <body>
        <div className="mx-auto max-w-site md:my-8 md:border md:border-olive-dark md:shadow-[6px_6px_0_var(--olive-dark)]">
          <header className="flex min-h-[88px] flex-col justify-end md:h-header bg-olive px-4 pb-3">
            <Link
              href="/"
              className="text-2xl leading-none font-bold text-cream no-underline hover:bg-transparent hover:text-cream-light"
            >
              {site.name}
            </Link>
            <p className="m-0 mt-2 text-sm text-cream-light">{site.tagline}</p>
          </header>

          <div className="flex flex-col gap-6 bg-cream p-4 md:flex-row md:gap-8 md:p-6">
            <div className="md:w-sidebar md:shrink-0">
              <Sidebar />
            </div>
            <main className="min-w-0 flex-1">{children}</main>
          </div>

          <footer className="flex flex-wrap justify-between gap-2 border-t border-rule bg-cream px-4 py-2 text-xs text-ink-muted md:px-6">
            <span>© {site.updated.slice(0, 4)} {site.name}</span>
            <span className="flex gap-3 md:hidden">
              {site.links.map((l) => (
                <a key={l.label} href={l.href}>
                  {l.label}
                </a>
              ))}
            </span>
            <span>last updated {site.updated} · no trackers</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
