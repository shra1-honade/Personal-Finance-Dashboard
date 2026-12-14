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
        <aside className="bg-rail text-rail-ink lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-6 lg:px-4 lg:py-6">
            <a href="/" className="flex shrink-0 items-center gap-2.5 px-2 text-rail-ink">
              <Mark />
              <span className="text-[17px] font-semibold tracking-[-0.01em]">Finance</span>
            </a>
            <Nav />
          </div>
          <div className="flex gap-1 border-t border-rail-hover px-4 py-2 lg:mt-auto lg:flex-col lg:py-4">
            <SyncButton />
            <ConnectBank />
          </div>
        </aside>
        <main className="mx-auto w-full max-w-[1240px] px-5 py-7 sm:px-8 lg:py-10">{children}</main>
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
