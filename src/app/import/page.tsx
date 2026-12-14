import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ImportUI } from "@/components/import-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import · Finance" };

export default function ImportPage() {
  const db = getDb();
  const existing = db.all<{ name: string; institution: string; subtype: string | null }>(sql`
    SELECT a.name, i.institution_name AS institution, a.subtype FROM accounts a JOIN items i ON i.id = a.item_id
    WHERE i.provider = 'csv' ORDER BY a.name`);
  const hasDemo = !!db.get(sql`SELECT 1 FROM items WHERE provider = 'demo'`);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Import transactions</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Download a CSV from your bank&apos;s website (Chase, SoFi, Capital One, Amex all offer one) and drop it here.
          The file is read on your own server and never leaves it. Re-importing the same or an overlapping file won&apos;t create duplicates.
        </p>
      </div>
      <ImportUI existing={existing} hasDemo={hasDemo} />
    </div>
  );
}
