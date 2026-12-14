"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { usePlaidLink, type PlaidLinkOnSuccess } from "react-plaid-link";
import { Landmark } from "lucide-react";

/** Fetches a link token, opens Plaid Link, then exchanges the public token server-side. */
export function ConnectBank() {
  const router = useRouter();
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSuccess = useCallback<PlaidLinkOnSuccess>(async (publicToken, meta) => {
    if (!publicToken) return setError("Plaid did not return a token");
    const res = await fetch("/api/plaid/exchange", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ publicToken, institutionName: meta.institution?.name ?? "Bank" }),
    });
    if (!res.ok) setError("Could not connect the bank");
    setLinkToken(null);
    router.refresh();
  }, [router]);

  const { open, ready } = usePlaidLink({ token: linkToken, onSuccess, onExit: () => setLinkToken(null) });
  useEffect(() => { if (linkToken && ready) open(); }, [linkToken, ready, open]);

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={async () => {
          setError(null);
          const res = await fetch("/api/plaid/link-token", { method: "POST" });
          if (!res.ok) return setError("Plaid isn't set up yet. Add keys to .env (see .env.example).");
          setLinkToken((await res.json()).linkToken);
        }}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-rail-muted lg:min-h-0 lg:w-full lg:justify-start transition-colors duration-150 hover:bg-rail-hover/60 hover:text-rail-ink"
      >
        <Landmark aria-hidden className="size-4" strokeWidth={1.75} />
        <span className="max-lg:sr-only">Connect a bank</span>
      </button>
      {error && <span role="alert" className="max-w-[14rem] px-3 text-xs leading-snug text-rail-ink">{error}</span>}
    </div>
  );
}
