"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, FileUp, LayoutDashboard, MessageSquareText, SlidersHorizontal } from "lucide-react";

const LINKS = [
  { href: "/", label: "Overview", Icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", Icon: ArrowLeftRight },
  { href: "/chat", label: "Ask", Icon: MessageSquareText },
  { href: "/import", label: "Import", Icon: FileUp },
  { href: "/settings", label: "Settings", Icon: SlidersHorizontal },
];

/** Sidebar list on large screens; a five-tab bar along the bottom (thumb reach) on phones and tablets. */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main"
         className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-rail-hover bg-rail pb-[env(safe-area-inset-bottom)] lg:static lg:flex lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:pb-0">
      {LINKS.map(({ href, label, Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150 lg:min-h-0 lg:flex-row lg:justify-start lg:gap-2.5 lg:rounded-md lg:px-3 lg:py-2 lg:text-sm ${
                  active ? "text-rail-ink lg:bg-rail-hover" : "text-rail-muted hover:text-rail-ink lg:hover:bg-rail-hover/60"}`}>
            <Icon aria-hidden className="size-5 lg:size-4" strokeWidth={active ? 2.25 : 1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
