// Génère public/data/catalogue.json pour le catalogue public (public/index.html)
// à partir des données de référence de l'app coach (public/coach.html) et de public/data/fiches.json.
// Usage : node scripts/build-catalogue.mjs
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../public/coach.html", import.meta.url), "utf8");
const fichesJson = JSON.parse(readFileSync(new URL("../public/data/fiches.json", import.meta.url), "utf8"));

/** Extrait le littéral (objet ou tableau) qui suit `const NAME=` en respectant chaînes et gabarits. */
function literal(name) {
  const m = src.match(new RegExp(`const ${name}\\s*=\\s*`));
  if (!m) throw new Error(`introuvable : ${name}`);
  let i = m.index + m[0].length;
  const open = src[i], close = open === "{" ? "}" : "]";
  let depth = 0, q = null;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === "\\") { j++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return vm.runInNewContext("(" + src.slice(i, j + 1) + ")");
  }
  throw new Error(`fin introuvable : ${name}`);
}
/** Ajouts faits après coup : Object.assign(NAME,{...}) */
function assigns(name, target) {
  for (const m of src.matchAll(new RegExp(`Object\\.assign\\(${name},\\s*`, "g"))) {
    let i = m.index + m[0].length, depth = 0, q = null;
    if (src[i] !== "{") continue;
    for (let j = i; j < src.length; j++) {
      const c = src[j];
      if (q) { if (c === "\\") { j++; continue; } if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === "`") { q = c; continue; }
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) { Object.assign(target, vm.runInNewContext("(" + src.slice(i, j + 1) + ")")); break; }
    }
  }
  return target;
}

const RAW = literal("RAW"), EST = literal("EST"), FUND = literal("FUND"), EST_FAMNUM = literal("EST_FAMNUM");
const FAM = literal("FAM"), FAM_ORDER = literal("FAM_ORDER"), FAM_LABEL = literal("FAM_LABEL");
const PRE = literal("PRE");
const POSTES_EL = assigns("POSTES_EL", literal("POSTES_EL"));
const POSTES_FAM = assigns("POSTES_FAM", literal("POSTES_FAM"));
const POSTE_INFO = assigns("POSTE_INFO", literal("POSTE_INFO"));
const FICHE_DEF = assigns("FICHE_DEF", literal("FICHE_DEF"));

// Même fusion que l'app coach : le programme reçoit la valeur EST, les autres éléments EST sont ajoutés.
const by = {};
EST.forEach((x) => { if (x.stv) by[x.a + x.stv] = x; });
RAW.forEach((e) => { const x = e.stv && by[e.a + e.stv]; if (x) { e.v = x.v; e.i = x.i; if (e.a !== "sol" || !e.s) e.s = x.s; x.dup = 1; } });
const XTRA = EST.filter((x) => !x.dup).map((x) => ({ id: x.id, a: x.a, n: x.n, c: [], stv: x.stv || "", s: x.s || "", h: /--/.test(x.n), v: x.v || "", i: x.i || 0, x: 1 }));

const CATS = ["C1", "C2", "C3", "C4", "C5", "C6", "C7"];
const minCat = (e) => { if (e.base) return -1; const ix = (e.c || []).map((c) => CATS.indexOf(c)).filter((i) => i >= 0); return ix.length ? Math.min(...ix) : 99; };
const famKey = (e) => (e.a === "sol" ? FAM[e.s] || "Autres" : e.s || (minCat(e) < 99 ? `Éléments ${CATS[minCat(e)]}` : "Autres éléments"));
const famLabel = (a, k) => {
  if (a === "sol") return FAM_LABEL[k] || k;
  const t = String(k).replace(/^Les? /, "").replace(/^L'/, "").replace(/ et les /g, " et ").replace(/ - les /gi, " - ").replace(/, les /g, ", ").replace(/\bsusp\./g, "suspension").replace(/\bav\./g, "avant").replace(/\barr\./g, "arrière").replace(/\brenv\./g, "renversé").replace(/^Elancer$/, "Élancer").replace(/, etc\./, "");
  return t.replace(/^./, (c) => c.toUpperCase());
};
const famRank = (a, k) => {
  if (a === "sol") { const i = FAM_ORDER.indexOf(k); if (i >= 0) return i; }
  const n = EST_FAMNUM[a + "|" + k]; if (n) return 100 + (n % 100);
  const m = String(k).match(/C(\d)$/); return m ? 300 + +m[1] : 400;
};

const els = [...FUND, ...RAW, ...XTRA].map((e) => {
  const o = { id: e.id, a: e.a, n: e.n, fk: famKey(e) };
  if (/^\d{5}$/.test(e.stv || "")) o.stv = e.stv;
  if (e.v) o.v = e.v;
  const c = (e.c || []).filter((x) => CATS.includes(x)); if (c.length) o.c = c;
  if (e.h || /--/.test(e.n)) o.h = 1;
  if (e.i) o.i = 1;
  if (e.base) o.base = 1;
  if (e.x) o.x = 1;
  return o;
});

const ENGINS = [["sol", "Sol"], ["anneaux", "Anneaux balançants"], ["saut", "Saut"], ["bp", "Barres parallèles"], ["reck", "Barre fixe"], ["ba", "Barres asymétriques"]];
const fams = {};
for (const [a] of ENGINS) {
  const ks = [...new Set(els.filter((e) => e.a === a).map((e) => e.fk))];
  ks.sort((x, y) => famRank(a, x) - famRank(a, y) || x.localeCompare(y, "fr"));
  fams[a] = ks.map((k) => ({ k, l: famLabel(a, k) }));
}

// Fiches : version intégrée au code (prioritaire) puis fiches.json.
const fiches = { ...fichesJson.el, ...FICHE_DEF };
const postesEl = { ...fichesJson.postesEl, ...POSTES_EL };
const postes = { ...POSTE_INFO, ...fichesJson.postes };
for (const [n, d] of Object.entries(POSTE_INFO)) postes[n] = { ...(fichesJson.postes[n] || {}), ...d };

const out = {
  v: new Date().toISOString().slice(0, 10),
  engins: ENGINS.map(([k, l]) => ({ k, l })),
  est: { sol: "EST Sol 2025-09", anneaux: "EST Anneaux balançants 2025-09", saut: "EST Saut 2025-01", reck: "EST Barre fixe 2025-01", bp: "EST Barres parallèles 2025-01", ba: "EST Barres asymétriques scolaires 2018-04" },
  fams, els, pre: PRE, fiches, postesEl, postesFam: POSTES_FAM, postes,
};
writeFileSync(new URL("../public/data/catalogue.json", import.meta.url), JSON.stringify(out));
console.log(`${els.length} éléments, ${Object.keys(fiches).length} fiches, ${Object.keys(postes).length} postes`);
