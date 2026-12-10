import { newEtag, ready, sql } from "./pg";

// Accès aux documents JSON de GETUMA, stockés dans Postgres (table docs).
// Même interface que l'ancien stockage Blob : un document par chemin, écriture conditionnelle par etag.
export type Doc = Record<string, unknown>;

class PreconditionFailed extends Error {
  constructor() {
    super("precondition failed");
    this.name = "BlobPreconditionFailedError";
  }
}

export async function readDoc(p: string): Promise<{ data: Doc; etag: string } | null> {
  await ready();
  const rows = (await sql()`select data, etag from docs where path = ${p}`) as { data: Doc; etag: string }[];
  return rows[0] ? { data: rows[0].data, etag: rows[0].etag } : null;
}

export async function writeDoc(p: string, data: Doc, etag?: string) {
  await ready();
  const txt = JSON.stringify(data);
  const e = newEtag();
  if (etag) {
    const rows = (await sql()`update docs set data = ${txt}::jsonb, etag = ${e}, updated_at = now() where path = ${p} and etag = ${etag} returning path`) as unknown[];
    if (!rows.length) throw new PreconditionFailed();
  } else {
    await sql()`insert into docs (path, data, etag) values (${p}, ${txt}::jsonb, ${e}) on conflict (path) do update set data = excluded.data, etag = excluded.etag, updated_at = now()`;
  }
  return { pathname: p, etag: e };
}

export async function deleteDoc(p: string) {
  await ready();
  await sql()`delete from docs where path = ${p}`;
}

export async function listPaths(prefix: string): Promise<string[]> {
  await ready();
  const rows = (await sql()`select path from docs where starts_with(path, ${prefix}) order by path`) as { path: string }[];
  return rows.map((r) => r.path);
}

/** Tous les documents d'un préfixe en une seule requête (remplace liste + une lecture par document). */
export async function readPrefix(prefix: string): Promise<{ path: string; data: Doc }[]> {
  await ready();
  return (await sql()`select path, data from docs where starts_with(path, ${prefix})`) as { path: string; data: Doc }[];
}

export function deepMerge(a: Doc | undefined, b: Doc): Doc {
  const o: Doc = { ...(a || {}) };
  for (const k of Object.keys(b)) {
    const v = b[k];
    const cur = o[k];
    o[k] =
      v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object" && !Array.isArray(cur)
        ? deepMerge(cur as Doc, v as Doc)
        : v;
  }
  return o;
}

/** Lecture, modification, écriture conditionnelle (ifMatch), avec quelques essais en cas de conflit. */
export async function updateDoc(p: string, fn: (cur: Doc | null) => Doc | null): Promise<Doc | null> {
  for (let i = 0; i < 4; i++) {
    const cur = await readDoc(p);
    const next = fn(cur ? cur.data : null);
    if (next === null) return cur ? cur.data : null;
    try {
      await writeDoc(p, next, cur?.etag);
      return next;
    } catch (e) {
      const err = e as Error;
      if (err.name !== "BlobPreconditionFailedError" && !/precondition/i.test(err.message || "")) throw e;
    }
  }
  throw new Error("conflict");
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** Numéro de révision de la base : changé à chaque écriture, pour que les clients et les instances sachent qu'il faut relire. */
export const REV_PATH = "db/_rev.json";
export async function touchRev() {
  const v = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await writeDoc(REV_PATH, { v });
  return v;
}
