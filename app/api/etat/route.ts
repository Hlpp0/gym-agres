import { json } from "@/lib/blobdb";
import { ready, sql } from "@/lib/pg";

// État technique (sans données) : base joignable et import Blob fait ou en attente.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ready();
    const m = (await sql()`select v from meta where k = 'blob_import'`) as { v: string }[];
    const n = (await sql()`select count(*)::int as n from docs`) as { n: number }[];
    return json({ base: "ok", import: m[0]?.v || "?", documents: n[0]?.n ?? 0 });
  } catch (e) {
    const err = e as Error;
    return json({ base: err.name === "MigrationPending" ? "ok" : "erreur", import: "en attente", raison: err.message.slice(0, 200) }, 503);
  }
}
