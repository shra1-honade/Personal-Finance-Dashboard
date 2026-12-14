import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Nav } from "@/components/nav";
import { SyncButton } from "@/components/sync-button";
import { ConnectBank } from "@/components/connect-bank";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = { title: "Finance", description: "Self-hosted personal finance dashboard" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-screen lg:grid lg:grid-cols-[232px_1fr]">
        <aside className="flex items-center justify-between bg-rail px-3 py-1.5 text-rail-ink lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:justify-start lg:px-4 lg:py-6">
          <a href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 px-2 text-rail-ink lg:mb-6">
            <Mark />
            <span className="text-[17px] font-semibold tracking-[-0.01em]">Finance</span>
          </a>
          <Nav />
          <div className="flex items-start gap-1 lg:mt-auto lg:flex-col lg:items-stretch lg:border-t lg:border-rail-hover lg:pt-4">
            <SyncButton />
            <ConnectBank />
          </div>
        </aside>
        <main className="mx-auto w-full max-w-[1240px] px-5 pb-28 pt-6 sm:px-8 lg:py-10">{children}</main>
      </body>
    </html>
  );
}

/** Two stacked bars: the paycheck and the part you keep. */
function Mark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6">
      <rect x="2" y="4" width="20" height="7" rx="2" fill="currentColor" opacity="0.35" />
      <rect x="2" y="13" width="14" height="7" rx="2" fill="currentColor" />
    </svg>
  );
}
