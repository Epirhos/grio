/**
 * Lexique vivant (J12) et « reformule d'abord ». Pur, sans interface.
 * Une définition : une ligne « Terme := définition » (« est défini par »). Pas « :: », déjà pris par
 * les cartes (« ? Q :: R ») et par les champs Dataview d'Obsidian (ADR 0010).
 */
import { masquerFormules } from "./formules.js";
import { normaliser } from "./liens.js";
import { sansEncre } from "./encre.js";

export interface Definition { terme: string; definition: string; noteId: string; espaceId?: string }

const nettoyer = (s: string) => s.replace(/^[-*>\s]+/, "").replace(/^#+\s*/, "").replace(/[*_`]/g, "").trim();

export function definitionsDe(note: { id: string; texte: string; espaceId?: string }): Definition[] {
  const res: Definition[] = [];
  for (const brute of sansEncre(note.texte).split("\n")) {
    const l = brute.trim().replace(/^\\\?/, "?");
    if (l.startsWith("?")) continue;
    // Un « := » à l'intérieur d'une formule ($f := x^2$) n'est pas une définition.
    const i = masquerFormules(l).indexOf(":=");
    if (i <= 0) continue;
    const terme = nettoyer(l.slice(0, i));
    const definition = l.slice(i + 2).trim();
    if (!terme || terme.length > 60 || terme.split(/\s+/).length > 5 || !definition) continue;
    res.push({ terme, definition, noteId: note.id, ...(note.espaceId ? { espaceId: note.espaceId } : {}) });
  }
  return res;
}

/** Termes regroupés (insensible à la casse/accents) ; un terme peut avoir plusieurs définitions. */
export function lexique(notes: ReadonlyArray<{ id: string; texte: string; espaceId?: string }>): Map<string, Definition[]> {
  const m = new Map<string, Definition[]>();
  for (const n of notes) for (const d of definitionsDe(n)) {
    const k = normaliser(d.terme);
    const liste = m.get(k) ?? [];
    if (!liste.some((x) => normaliser(x.definition) === normaliser(d.definition))) liste.push(d);
    m.set(k, liste);
  }
  return m;
}

/**
 * Un terme est souligné s'il a au moins 4 lettres, ou si c'est un sigle (TCP, ADN) :
 * « loi » ou « air » soulignés partout seraient du bruit.
 */
export const soulignable = (terme: string) => terme.trim().length >= 4 || /^[A-Z0-9]{2,3}$/.test(terme.trim());

/** Repli des lettres accentuées, caractère par caractère (garde les positions). */
const plier = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() || c;
const lettre = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

export interface Occurrence { debut: number; fin: number; cle: string }

/**
 * Occurrences des termes dans un texte : mot entier, casse et accents ignorés, pluriel simple (s, x).
 * Le plus long terme gagne en cas de chevauchement.
 */
export function occurrences(texte: string, cles: Iterable<string>): Occurrence[] {
  const plie = Array.from(texte, plier).join("");
  if (plie.length !== texte.length) return []; // cas exotique (ligatures) : on ne souligne rien plutôt que mal
  const termes = [...cles].filter((c) => c.length >= 2).sort((a, b) => b.length - a.length);
  const pris = new Uint8Array(texte.length);
  const res: Occurrence[] = [];
  for (const cle of termes) {
    let i = plie.indexOf(cle);
    while (i >= 0) {
      let fin = i + cle.length;
      if (plie[fin] === "s" || plie[fin] === "x") { if (!lettre(texte[fin + 1])) fin++; }
      const libre = !pris.subarray(i, fin).some(Boolean);
      if (libre && !lettre(texte[i - 1]) && !lettre(texte[fin])) {
        res.push({ debut: i, fin, cle });
        pris.fill(1, i, fin);
      }
      i = plie.indexOf(cle, i + 1);
    }
  }
  return res.sort((a, b) => a.debut - b.debut);
}

/**
 * Notions d'une note : termes définis, titres, mots en gras, questions « ? ».
 * Sert à « reformule d'abord » : ce qui manque au résumé de l'élève.
 */
export function notionsDe(texte: string): string[] {
  const n = new Map<string, string>();
  const ajouter = (s: string) => { const t = nettoyer(s).replace(/[?:.!]+$/, "").trim(); if (t.length >= 2 && t.length <= 60) n.set(normaliser(t), t); };
  for (const brute of sansEncre(texte).split("\n")) {
    const l = brute.trim();
    if (/^#{1,6}\s/.test(l)) ajouter(l);
    const i = l.indexOf(":=");
    if (i > 0 && !l.startsWith("?")) ajouter(l.slice(0, i));
    for (const m of l.matchAll(/\*\*([^*]{2,60})\*\*/g)) ajouter(m[1]!);
  }
  return [...n.values()];
}

/**
 * Notions « pas retrouvées mot pour mot » dans le résumé. Tolérant : accents, pluriels, préfixes
 * (« contrôle » / « contrôlée »), et une notion est retrouvée si la majorité de ses mots principaux y sont.
 * Sans IA, une paraphrase n'est pas reconnue : l'interface le dit honnêtement.
 */
export function absentesDuResume(resume: string, notions: readonly string[]): string[] {
  const r = ` ${normaliser(resume)} `;
  const vide = new Set(["le", "la", "les", "de", "des", "du", "un", "une", "et", "ou", "en", "a", "au", "aux", "pour", "par", "sur", "dans", "the", "of", "and"]);
  return notions.filter((notion) => {
    const nn = normaliser(notion);
    if (r.includes(` ${nn} `) || r.includes(` ${nn}s `)) return false;
    const mots = nn.split(" ").filter((m) => m.length > 2 && !vide.has(m));
    if (!mots.length) return true;
    const trouves = mots.filter((m) => r.includes(` ${m}`) || r.includes(` ${m.replace(/s$/, "")}`)).length;
    return trouves / mots.length < 0.5;
  });
}

/**
 * Index incrémental du lexique : une note dont le texte n'a pas changé n'est pas réanalysée
 * (frappe dans l'éditeur = une seule note relue).
 */
export class IndexLexique {
  private parNote = new Map<string, { texte: string; espaceId: string | undefined; defs: Definition[] }>();
  private termes: Map<string, Definition[]> | null = null;

  maj(notes: ReadonlyArray<{ id: string; texte: string; espaceId?: string }>): this {
    const vues = new Set<string>();
    for (const n of notes) {
      vues.add(n.id);
      const e = this.parNote.get(n.id);
      if (e && e.texte === n.texte && e.espaceId === n.espaceId) continue;
      const defs = definitionsDe(n);
      if (!e || JSON.stringify(e.defs) !== JSON.stringify(defs)) this.termes = null;
      this.parNote.set(n.id, { texte: n.texte, espaceId: n.espaceId, defs });
    }
    for (const id of [...this.parNote.keys()]) if (!vues.has(id)) { this.parNote.delete(id); this.termes = null; }
    return this;
  }

  /** Terme normalisé → définitions (plusieurs si elles diffèrent). */
  get tous(): Map<string, Definition[]> {
    if (!this.termes) {
      const m = new Map<string, Definition[]>();
      for (const { defs } of this.parNote.values()) for (const d of defs) {
        const k = normaliser(d.terme);
        const liste = m.get(k) ?? [];
        if (!liste.some((x) => normaliser(x.definition) === normaliser(d.definition))) liste.push(d);
        m.set(k, liste);
      }
      this.termes = m;
    }
    return this.termes;
  }

  /** Clés à souligner dans une note : pas celles qu'elle définit elle-même, ni les masquées. */
  clesPour(noteId: string, masques: ReadonlySet<string> = new Set()): string[] {
    const propres = new Set((this.parNote.get(noteId)?.defs ?? []).map((d) => normaliser(d.terme)));
    return [...this.tous].filter(([k, defs]) => !propres.has(k) && !masques.has(k) && soulignable(defs[0]!.terme)).map(([k]) => k);
  }
}
