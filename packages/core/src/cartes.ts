/**
 * Cartes de révision tirées des notes (J9). Le texte reste dans le Markdown :
 *   ? Question
 *   Réponse sur une ou plusieurs lignes (jusqu'à une ligne vide ou la prochaine « ? »)
 * ou sur une ligne : « ? Question :: Réponse ».
 * L'état de mémoire (FSRS) est rangé ailleurs, sous un id stable : note + empreinte de la question.
 */
import { masquerFormules } from "./formules.js";
import { normaliser } from "./liens.js";
import { sansEncre } from "./encre.js";
import { reviser, type Memoire, type NoteFsrs } from "./fsrs.js";

export interface CarteTiree {
  id: string;
  noteId: string;
  question: string;
  reponse: string;
}

/** Empreinte courte et stable (FNV-1a 32 bits) d'un texte normalisé. */
export function empreinte(texte: string): string {
  let h = 0x811c9dc5;
  for (const c of normaliser(texte)) { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

const nettoyer = (l: string) => l.replace(/^\\\?/, "?");

export function cartesDe(note: { id: string; texte: string }): CarteTiree[] {
  const lignes = sansEncre(note.texte).split("\n");
  const res: CarteTiree[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = nettoyer(lignes[i]!.trim());
    if (!l.startsWith("?")) continue;
    let question = l.replace(/^\?\s*/, "");
    if (!question) continue;
    let reponse = "";
    const sep = masquerFormules(question).indexOf("::");
    if (sep >= 0) {
      reponse = question.slice(sep + 2).trim();
      question = question.slice(0, sep).trim();
    } else {
      const corps: string[] = [];
      for (let j = i + 1; j < lignes.length; j++) {
        const s = nettoyer(lignes[j]!.trim());
        if (s.startsWith("?")) break;
        if (!s) { if (corps.length) break; continue; }
        corps.push(lignes[j]!);
      }
      reponse = corps.join("\n").trim();
    }
    const id = `${note.id}:${empreinte(question)}`;
    if (!res.some((c) => c.id === id)) res.push({ id, noteId: note.id, question, reponse });
  }
  return res;
}

export interface OptionsFile {
  maintenant: string;
  /** Nouvelles cartes par jour (défaut 10). */
  nouvellesParJour?: number;
  /** Nouvelles déjà vues aujourd'hui. */
  nouvellesDejaVues?: number;
  /** Plafond de révisions dues par jour (défaut 200) : un gros retard s'étale sur plusieurs jours. */
  plafondDues?: number;
}

/** Une carte sans réponse écrite est « à compléter » : jamais proposée en révision. */
export const aCompleter = (c: Pick<CarteTiree, "reponse">) => !c.reponse.trim();

/**
 * File du jour : cartes dues (les plus anciennes d'abord), plafonnées ; puis des nouvelles
 * dans la limite du jour. `retard` = dues laissées pour les jours suivants.
 */
export function fileDuJour<C extends { id: string; reponse?: string }>(cartes: readonly C[], etats: Readonly<Record<string, Memoire>>, o: OptionsFile): { dues: C[]; nouvelles: C[]; retard: number } {
  const t = Date.parse(o.maintenant);
  const pretes = cartes.filter((c) => c.reponse === undefined || c.reponse.trim());
  const toutes = pretes.filter((c) => etats[c.id] && Date.parse(etats[c.id]!.echeance) <= t)
    .sort((a, b) => Date.parse(etats[a.id]!.echeance) - Date.parse(etats[b.id]!.echeance));
  const plafond = o.plafondDues ?? 200;
  const reste = Math.max(0, (o.nouvellesParJour ?? 10) - (o.nouvellesDejaVues ?? 0));
  const nouvelles = pretes.filter((c) => !etats[c.id]).slice(0, reste);
  return { dues: toutes.slice(0, plafond), nouvelles, retard: Math.max(0, toutes.length - plafond) };
}

/* ------------------------------------------------------------------ */
/* Journal de révision (ajout seul, fusionnable) et identité stable     */
/* ------------------------------------------------------------------ */


/** Une révision. Le journal n'est jamais réécrit : fusionner deux appareils = réunir les journaux. */
export interface EntreeJournal {
  id: string;
  carteId: string;
  date: string;
  note: NoteFsrs;
  /** Secondes passées sur la carte (estimation de la durée des séances). */
  duree?: number;
  /** Texte de la question au moment de la révision : permet de retrouver une carte retouchée hors de Grio. */
  question: string;
  noteId: string;
}

/** Ancien id de carte → nouvel id (question retouchée). Ajout seul, lui aussi. */
export type Alias = Record<string, string>;

export function resoudreAlias(id: string, alias: Readonly<Alias>): string {
  const vus = new Set<string>();
  while (alias[id] && !vus.has(id)) { vus.add(id); id = alias[id]!; }
  return id;
}

/** Fusion de deux journaux (dédoublonnés par id, triés par date). */
export function fusionnerJournaux(a: readonly EntreeJournal[], b: readonly EntreeJournal[]): EntreeJournal[] {
  const parId = new Map([...a, ...b].map((e) => [e.id, e]));
  return [...parId.values()].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
}

/** État de mémoire de chaque carte, recalculé en rejouant le journal. */
export function etatsDepuisJournal(journal: readonly EntreeJournal[], alias: Readonly<Alias> = {}, retention = 0.9): Record<string, Memoire> {
  const etats: Record<string, Memoire> = {};
  const tries = [...journal].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
  for (const e of tries) {
    const id = resoudreAlias(e.carteId, alias);
    etats[id] = reviser(etats[id], e.note, e.date, retention);
  }
  return etats;
}

/** Similarité de Dice sur les bigrammes (0 à 1), après normalisation. */
export function similarite(a: string, b: string): number {
  const x = normaliser(a), y = normaliser(b);
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const bigrammes = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
  const bx = bigrammes(x), by = bigrammes(y);
  let commun = 0;
  for (const [k, n] of bx) commun += Math.min(n, by.get(k) ?? 0);
  return (2 * commun) / (x.length - 1 + y.length - 1);
}

/**
 * Cartes dont la question a été retouchée : une carte connue du journal qui n'existe plus,
 * et une carte de la même note sans historique, assez semblables (≥ 0,8) → nouvel alias.
 */
export function rapprocher(cartes: readonly CarteTiree[], journal: readonly EntreeJournal[], alias: Readonly<Alias>): Alias {
  const actuelles = new Set(cartes.map((c) => c.id));
  const avecHistoire = new Set(journal.map((e) => resoudreAlias(e.carteId, alias)));
  const orphelines = new Map<string, { question: string; noteId: string }>();
  for (const e of journal) {
    const id = resoudreAlias(e.carteId, alias);
    if (!actuelles.has(id)) orphelines.set(id, { question: e.question, noteId: e.noteId });
  }
  const ajouts: Alias = {};
  const prises = new Set<string>();
  for (const [ancien, o] of orphelines) {
    let meilleure: CarteTiree | undefined, score = 0.8;
    for (const c of cartes) {
      if (c.noteId !== o.noteId || avecHistoire.has(c.id) || prises.has(c.id)) continue;
      const s = similarite(o.question, c.question);
      if (s >= score) { score = s; meilleure = c; }
    }
    if (meilleure) { ajouts[ancien] = meilleure.id; prises.add(meilleure.id); }
  }
  return ajouts;
}

/** Début du « jour de révision » : 4 h du matin, heure locale (réviser à 1 h compte pour la veille). */
export function debutJourRevision(maintenant: Date): Date {
  const d = new Date(maintenant);
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  d.setHours(4, 0, 0, 0);
  return d;
}

/** Mélange les cours (round robin) en gardant l'ordre interne de chaque cours. */
export function entrelacer<C>(cartes: readonly C[], groupe: (c: C) => string): C[] {
  const paquets = new Map<string, C[]>();
  for (const c of cartes) { const g = groupe(c); paquets.set(g, [...(paquets.get(g) ?? []), c]); }
  const files = [...paquets.values()];
  const res: C[] = [];
  for (let i = 0; res.length < cartes.length; i++) for (const f of files) if (f[i] !== undefined) res.push(f[i]!);
  return res;
}

/** Durée estimée d'une séance : médiane réelle des 50 dernières cartes, 10 s au départ. */
export function secondesParCarte(journal: readonly EntreeJournal[]): number {
  const d = journal.filter((e) => e.duree && e.duree > 0 && e.duree < 600).slice(-50).map((e) => e.duree!).sort((a, b) => a - b);
  if (!d.length) return 10;
  const m = Math.floor(d.length / 2);
  return d.length % 2 ? d[m]! : (d[m - 1]! + d[m]!) / 2;
}
