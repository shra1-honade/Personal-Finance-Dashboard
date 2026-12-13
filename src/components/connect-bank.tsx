"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { usePlaidLink, type PlaidLinkOnSuccess } from "react-plaid-link";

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
    <div className="flex items-center gap-2">
      {error && <span className="text-sm text-red-600">{error}</span>}
      <button
        onClick={async () => {
          setError(null);
          const res = await fetch("/api/plaid/link-token", { method: "POST" });
          if (!res.ok) return setError("Plaid is not configured (see .env.example)");
          setLinkToken((await res.json()).linkToken);
        }}
        className="rounded-md bg-[var(--series-1)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
      >
        Connect bank
      </button>
    </div>
  );
}
