/**
 * Budget de contexte (J39, ADR 0036) : ce que Grio confie à un assistant IA doit être court, ciblé et sûr.
 * Pur et testable : estimation des tokens, élagage, passages pertinents (BM25), masquage des secrets, fusion RRF.
 */
import { normaliser } from "./liens.js";

/** Estimation prudente (±15 %) : en français, environ 3,5 caractères par token chez les grands fournisseurs. */
export const estimerTokens = (texte: string) => Math.ceil(texte.length / 3.5);

/** Retire null, undefined, chaînes et tableaux vides : chaque clé inutile coûte des tokens à chaque appel. */
export function elaguer<T>(x: T): T {
  if (Array.isArray(x)) return x.map(elaguer).filter((v) => v !== undefined && v !== null) as T;
  if (x && typeof x === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) {
      const w = elaguer(v);
      if (w === null || w === undefined || w === "" || (Array.isArray(w) && w.length === 0)) continue;
      o[k] = w;
    }
    return o as T;
  }
  return x;
}

const VIDES = new Set("le la les un une des de du d l et ou a au aux en dans sur pour par avec sans ce cette ces que qui quoi est sont il elle on je tu nous vous ils elles se sa son ses leur leurs ne pas plus the of and to in is".split(" "));
const motsDe = (s: string) => normaliser(s).split(" ").filter((m) => m.length > 1 && !VIDES.has(m));

export interface Passage { titre: string; texte: string }
export interface Selection { sommaire: string[]; passages: Passage[]; omis: number; complet: boolean }

/** Découpe une note en passages : un titre (#…) ouvre une section, les paragraphes la composent. */
function decouper(markdown: string): Passage[] {
  const res: Passage[] = [];
  let titre = "";
  for (const bloc of markdown.split(/\n{2,}/)) {
    const t = bloc.trim();
    if (!t) continue;
    const h = /^#{1,6}\s+(.+)$/m.exec(t);
    if (h && t.split("\n").length === 1) { titre = h[1]!.trim(); continue; }
    res.push({ titre, texte: t });
  }
  return res;
}

/**
 * Les passages qui répondent le mieux à la question, dans la limite du budget, remis dans l'ordre de la note.
 * Sans question : le début de la note. Toujours : le sommaire (titres), pour que l'assistant sache ce qui manque.
 */
export function passagesPertinents(markdown: string, question: string | undefined, budgetTokens: number): Selection {
  const tous = decouper(markdown);
  const sommaire = [...markdown.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => m[1]!.trim()).slice(0, 40);
  if (estimerTokens(markdown) <= budgetTokens) return { sommaire: [], passages: [{ titre: "", texte: markdown }], omis: 0, complet: true };
  const q = question ? motsDe(question) : [];
  let ordre = tous.map((_, i) => i);
  if (q.length) {
    // BM25 (k1 = 1,2 ; b = 0,75) sur les passages de la note, titre de section compris.
    const docs = tous.map((p) => motsDe(`${p.titre} ${p.texte}`));
    const moy = docs.reduce((s, d) => s + d.length, 0) / Math.max(1, docs.length);
    const df = new Map<string, number>();
    for (const m of new Set(q)) df.set(m, docs.filter((d) => d.includes(m)).length);
    const score = (d: string[]) => q.reduce((s, m) => {
      const f = d.filter((x) => x === m).length;
      if (!f) return s;
      const idf = Math.log(1 + (docs.length - df.get(m)! + 0.5) / (df.get(m)! + 0.5));
      return s + idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.length / moy));
    }, 0);
    const scores = docs.map(score);
    ordre = ordre.filter((i) => scores[i]! > 0).sort((a, b) => scores[b]! - scores[a]!);
  }
  const choisis: number[] = [];
  let reste = budgetTokens - estimerTokens(sommaire.join("\n"));
  for (const i of ordre) {
    const cout = estimerTokens(tous[i]!.texte) + 4;
    if (cout > reste) { if (!q.length) break; continue; }
    choisis.push(i); reste -= cout;
  }
  choisis.sort((a, b) => a - b);
  return { sommaire, passages: choisis.map((i) => tous[i]!), omis: tous.length - choisis.length, complet: false };
}

/** Somme de Luhn : distingue un numéro de carte d'un simple nombre long. */
function luhn(chiffres: string): boolean {
  let s = 0;
  for (let i = 0; i < chiffres.length; i++) {
    let d = Number(chiffres[chiffres.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    s += d;
  }
  return s % 10 === 0;
}

/**
 * Ce qui ne doit jamais partir vers une IA, même dans une note partagée : clés et jetons, mots de passe,
 * IBAN, cartes bancaires, adresses e-mail et numéros de téléphone (souvent ceux d'autres personnes).
 */
export function masquerSecrets(texte: string): { texte: string; masques: number } {
  let masques = 0;
  const m = (rempl: string) => () => { masques++; return rempl; };
  const t = texte
    .replace(/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abpr]-[A-Za-z0-9-]{10,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, m("[clé masquée]"))
    .replace(/\b(mot de passe|mdp|password|passwd|code pin|pin)(\s*[:=]\s*)\S+/gi, (_t, k: string, sep: string) => { masques++; return `${k}${sep}[masqué]`; })
    .replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, m("[IBAN masqué]"))
    .replace(/\b(?:\d[ -]?){13,19}\b/g, (x) => { const c = x.replace(/\D/g, ""); if (c.length >= 13 && luhn(c)) { masques++; return "[carte masquée]"; } return x; })
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, m("[e-mail masqué]"))
    .replace(/(?:\+33\s?|\b0)[1-9](?:[ .-]?\d{2}){4}\b/g, m("[téléphone masqué]"));
  return { texte: t, masques };
}

/** Fusion de classements (Reciprocal Rank Fusion, k = 60) : prête pour une recherche hybride mots + sens. */
export function fusionRRF(listes: readonly (readonly string[])[], k = 60): string[] {
  const s = new Map<string, number>();
  for (const l of listes) l.forEach((id, rang) => s.set(id, (s.get(id) ?? 0) + 1 / (k + rang + 1)));
  return [...s].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
