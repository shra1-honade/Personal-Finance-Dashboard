"use client";
import { formatCents } from "@/lib/money";

export const monthLabel = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

type Payload = { name?: string; value?: number; color?: string; payload?: { month?: string } };

/** Shared tooltip: text in text tokens; color only on the swatch. */
export function ChartTooltip({ active, payload }: { active?: boolean; payload?: Payload[] }) {
  if (!active || !payload?.length) return null;
  const month = payload[0].payload?.month;
  return (
    <div className="rounded-lg border border-line bg-panel px-3 py-2 text-xs shadow-[0_4px_16px_-4px_rgb(0_0_0/0.18)]">
      {month && (
        <div className="mb-1 font-medium">
          {new Date(`${month}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
        </div>
      )}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted">{p.name}</span>
          <span className="ml-auto pl-3 num">{formatCents(p.value ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}
