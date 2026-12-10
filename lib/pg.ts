import { neon } from "@neondatabase/serverless";
import { get, list } from "@vercel/blob";

// Base Postgres (Neon) de GETUMA : une table de documents JSON, même modèle que l'ancien Blob
// (un document par chemin, ex. db/gymnasts/abc.json). Les médias restent dans Blob.
// Variable requise : DATABASE_URL (ou POSTGRES_URL), créée par l'intégration Neon de Vercel.

type Sql = ReturnType<typeof neon>;
let client: Sql | null = null;
export function sql(): Sql {
  if (!client) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL manquant");
    client = neon(url);
  }
  return client;
}

export class MigrationPending extends Error {
  constructor(m: string) {
    super(m);
    this.name = "MigrationPending";
  }
}

const G = globalThis as Record<string, unknown>;

/** Crée les tables au premier appel, puis importe une seule fois les documents de l'ancien Blob. */
export function ready(): Promise<void> {
  const p = (G.__getumaPg as Promise<void> | undefined) ?? (G.__getumaPg = init());
  // En cas d'échec, on réessaiera au prochain appel.
  p.catch(() => {
    if (G.__getumaPg === p) G.__getumaPg = undefined;
  });
  return p;
}

async function init() {
  const q = sql();
  await q`create table if not exists docs (path text primary key, data jsonb not null, etag text not null, updated_at timestamptz not null default now())`;
  await q`create table if not exists meta (k text primary key, v text not null)`;
  const done = (await q`select v from meta where k = 'blob_import'`) as { v: string }[];
  if (done.length) return;
  if (process.env.SKIP_BLOB_IMPORT === "1") {
    await q`insert into meta (k, v) values ('blob_import', 'skipped ' || now()::text) on conflict (k) do nothing`;
    return;
  }
  await importFromBlob();
}

/** Copie tous les documents JSON du Blob (sauf media/) dans Postgres. Sans écraser ce qui existe déjà. */
async function importFromBlob() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new MigrationPending("BLOB_READ_WRITE_TOKEN absent : import impossible");
  const q = sql();
  const paths: string[] = [];
  try {
    let cursor: string | undefined;
    do {
      const r = await list({ cursor, limit: 1000 });
      for (const b of r.blobs) if (!b.pathname.startsWith("media/") && b.pathname.endsWith(".json")) paths.push(b.pathname);
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
  } catch (e) {
    throw new MigrationPending("Blob illisible (quota ?) : " + (e as Error).message);
  }
  let n = 0;
  for (const p of paths) {
    const r = await get(p, { access: "private", useCache: false }).catch((e) => {
      throw new MigrationPending("Lecture Blob impossible : " + (e as Error).message);
    });
    if (!r || r.statusCode !== 200) continue;
    const txt = await new Response(r.stream).text();
    await q`insert into docs (path, data, etag) values (${p}, ${txt}::jsonb, ${newEtag()}) on conflict (path) do nothing`;
    n++;
  }
  await q`insert into meta (k, v) values ('blob_import', ${`${n} documents le ` + new Date().toISOString()}) on conflict (k) do nothing`;
  console.log(`Import Blob vers Postgres : ${n} documents`);
}

export function newEtag() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
