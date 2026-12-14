"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

export function SyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true); setMsg(null);
          try {
            const res = await fetch("/api/sync", { method: "POST" });
            setMsg(res.ok ? "Synced just now" : "Sync failed. Try again.");
            router.refresh();
          } catch { setMsg("Sync failed. Check the server is running."); }
          finally { setBusy(false); }
        }}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-rail-muted lg:min-h-0 lg:w-full lg:justify-start transition-colors duration-150 hover:bg-rail-hover/60 hover:text-rail-ink disabled:opacity-60"
      >
        <RefreshCw aria-hidden className={`size-4 ${busy ? "animate-spin" : ""}`} strokeWidth={1.75} />
        <span className="max-lg:sr-only">{busy ? "Syncing" : "Sync accounts"}</span>
      </button>
      {msg && <span role="status" className="max-w-[14rem] px-3 text-xs text-rail-muted">{msg}</span>}
    </div>
  );
}
