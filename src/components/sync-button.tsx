"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function SyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try { await fetch("/api/sync", { method: "POST" }); router.refresh(); }
        finally { setBusy(false); }
      }}
      className="rounded-md border border-[var(--grid)] px-3 py-1.5 text-sm hover:bg-[var(--grid)] disabled:opacity-50"
    >
      {busy ? "Syncing…" : "Sync now"}
    </button>
  );
}
