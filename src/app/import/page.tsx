import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ImportUI } from "@/components/import-ui";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import · Finance" };

export default function ImportPage() {
  const db = getDb();
  const existing = db.all<{ name: string; institution: string; subtype: string | null }>(sql`
    SELECT a.name, i.institution_name AS institution, a.subtype FROM accounts a JOIN items i ON i.id = a.item_id
    WHERE i.provider = 'csv' ORDER BY a.name`);
  const hasDemo = !!db.get(sql`SELECT 1 FROM items WHERE provider = 'demo'`);
  return (
    <div className="flex max-w-[960px] flex-col gap-6">
      <PageHeader
        title="Import transactions"
        lede={<>Download a CSV from your bank&apos;s website (Chase, SoFi, Capital One and Amex all offer one) and add it here.
          The file is read on your own server and never leaves it. Importing the same or an overlapping file again won&apos;t create duplicates.</>}
      />
      <ImportUI existing={existing} hasDemo={hasDemo} />
    </div>
  );
}
