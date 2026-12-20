import { rappel, type Memoire } from "./fsrs.js";

export type NiveauMaitrise = "acquis" | "fragile" | "neuf";

/** Seuils de la carte de maîtrise (docs/03-architecture/modele-donnees.md). */
export const SEUIL_ACQUIS = 0.8;
export const SEUIL_FRAGILE = 0.5;

export function niveauMaitrise(retention: number | undefined): NiveauMaitrise {
  if (retention === undefined || retention < SEUIL_FRAGILE) return "neuf";
  if (retention < SEUIL_ACQUIS) return "fragile";
  return "acquis";
}

// ——— Bilan « ce que je sais » (P7, J29, ADR 0026) ———

const JOUR_MS = 86_400_000;

/** Niveau d'une carte aujourd'hui : jamais vue = « neuf » (à apprendre). */
export function niveauCarte(m: Memoire | undefined, maintenant: number): NiveauMaitrise {
  if (!m) return "neuf";
  return niveauMaitrise(rappel(Math.max(0, (maintenant - Date.parse(m.derniere)) / JOUR_MS), m.stabilite));
}

export interface Compte { acquis: number; fragile: number; neuf: number; total: number; revues: number }
/** État d'une notion : jamais une moyenne, qui cacherait les cartes en échec. */
export type EtatNotion = "acquis" | "fragile" | "a_apprendre" | "peu";
export interface NotionBilan extends Compte { noteId: string; espaceId?: string; etat: EtatNotion }

export const REVUES_MIN_NOTION = 3;
export const PART_ACQUIS = 0.8;

const vide = (): Compte => ({ acquis: 0, fragile: 0, neuf: 0, total: 0, revues: 0 });
const ajouter = (c: Compte, n: NiveauMaitrise, vue: boolean) => { c[n]++; c.total++; if (vue) c.revues++; };

/** Acquise si ≥ 80 % des cartes sont acquises ; « peu » sous 3 cartes revues ; à apprendre si la moitié est neuve. */
export function etatNotion(c: Compte): EtatNotion {
  if (c.revues < REVUES_MIN_NOTION) return "peu";
  if (c.acquis / c.total >= PART_ACQUIS) return "acquis";
  if (c.neuf / c.total >= 0.5) return "a_apprendre";
  return "fragile";
}

const RANG: Record<EtatNotion, number> = { fragile: 0, a_apprendre: 1, peu: 2, acquis: 3 };

/** Maîtrise par notion (une note = une notion), puis par cours. Fragiles d'abord. */
export function bilanMaitrise<C extends { id: string; noteId: string; espaceId?: string }>(
  cartes: readonly C[], etats: Readonly<Record<string, Memoire>>, maintenant: number,
): { notions: NotionBilan[]; cours: Map<string, Compte> } {
  const parNote = new Map<string, Compte & { noteId: string; espaceId?: string }>();
  const cours = new Map<string, Compte>();
  for (const c of cartes) {
    const m = etats[c.id];
    const niv = niveauCarte(m, maintenant);
    let n = parNote.get(c.noteId);
    if (!n) { n = { noteId: c.noteId, ...(c.espaceId ? { espaceId: c.espaceId } : {}), ...vide() }; parNote.set(c.noteId, n); }
    ajouter(n, niv, !!m);
    const k = c.espaceId ?? "";
    if (!cours.has(k)) cours.set(k, vide());
    ajouter(cours.get(k)!, niv, !!m);
  }
  const notions = [...parNote.values()].map((n) => ({ ...n, etat: etatNotion(n) }))
    .sort((a, b) => RANG[a.etat] - RANG[b.etat] || b.fragile - a.fragile || b.neuf - a.neuf);
  return { notions, cours };
}

export const REVUES_MIN_PROJECTION = 10;

/**
 * Projection honnête au jour d'un contrôle, en fourchette : « bas » = cartes encore solides (rappel ≥ 0,8)
 * ce jour-là sans plus réviser ; « haut » = cartes revues, si les révisions prévues sont faites (FSRS vise 90 %).
 * null sous 10 cartes revues ou si le contrôle est passé.
 */
export function projectionControle(
  cartes: readonly { id: string }[], etats: Readonly<Record<string, Memoire>>, maintenant: number, jourJ: number,
): { bas: number; haut: number } | null {
  if (jourJ <= maintenant) return null;
  const vues = cartes.map((c) => etats[c.id]).filter((m): m is Memoire => !!m);
  if (vues.length < REVUES_MIN_PROJECTION) return null;
  const bas = vues.filter((m) => rappel((jourJ - Date.parse(m.derniere)) / JOUR_MS, m.stabilite) >= SEUIL_ACQUIS).length;
  return { bas, haut: vues.length };
}

/** Une tâche qui ressemble à une évaluation (contrôle, examen, partiel, DS, interro, bac, oral). */
export const estEvaluation = (titre: string) => /\b(contr[oô]le|examen|exam|partiel|ds|dst|interro(gation)?|bac|brevet|oral|qcm|test)\b/i.test(titre);

/** Régularité : jours distincts avec au moins une révision sur les 7 derniers jours (aujourd'hui compris). Pas de série. */
export function regularite(dates: readonly string[], maintenant: Date, jourLocal: (d: Date) => string): number {
  const debut = new Date(maintenant); debut.setHours(0, 0, 0, 0); debut.setDate(debut.getDate() - 6);
  return new Set(dates.map((d) => new Date(d)).filter((d) => d >= debut && d <= maintenant).map(jourLocal)).size;
}
