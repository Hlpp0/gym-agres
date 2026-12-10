import { json, readPrefix } from "@/lib/blobdb";

// Catalogue public : corrections de la bibliothèque faites par l'admin (collection content),
// sans compte. Seuls les champs publics sont renvoyés (pas de remarques de relecture).
// Le catalogue (public/index.html) fonctionne sans cette route : en cas d'erreur, il garde la version d'origine.
export const dynamic = "force-dynamic";

const PRIVATE = new Set(["rev", "ok", "by"]);

export async function GET() {
  try {
    const rows = await readPrefix("db/content/");
    const out: Record<string, Record<string, unknown>> = {};
    for (const { path, data } of rows) {
      const id = path.slice("db/content/".length).replace(/\.json$/, "");
      if (!/^(el_|po_|ex_|fams$)/.test(id) || !data) continue;
      const d: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) if (!PRIVATE.has(k)) d[k] = v;
      out[id] = d;
    }
    return json({ content: out }, 200, { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400" });
  } catch {
    return json({ content: null }, 503);
  }
}
