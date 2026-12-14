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

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mx-1 flex w-full gap-1 overflow-x-auto lg:mx-0 lg:flex-col lg:overflow-visible">
      {LINKS.map(({ href, label, Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                  active ? "bg-rail-hover text-rail-ink" : "text-rail-muted hover:bg-rail-hover/60 hover:text-rail-ink"}`}>
            <Icon aria-hidden className="size-4" strokeWidth={active ? 2.25 : 1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
