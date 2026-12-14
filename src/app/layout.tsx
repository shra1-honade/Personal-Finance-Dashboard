import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Finance", description: "Self-hosted personal finance dashboard" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-[var(--grid)] bg-[var(--surface-1)]">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3 text-sm">
            <Link href="/" className="font-semibold">Finance</Link>
            <Link href="/" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Dashboard</Link>
            <Link href="/transactions" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Transactions</Link>
            <Link href="/chat" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Ask</Link>
            <Link href="/import" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Import</Link>
            <Link href="/settings" className="ml-auto text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Settings</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
