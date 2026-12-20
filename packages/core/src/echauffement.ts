/**
 * Échauffement avant un cours (P5, J28, ADR 0025) : 3 questions du cours, non notées,
 * proposées autour du début du créneau. Logique pure.
 */
import { rappel, type Memoire } from "./fsrs.js";

export const QUESTIONS_ECHAUFFEMENT = 3;
export const AVANT_MIN = 15; // aligné sur le rappel « cours » (15 min avant)
export const APRES_MIN = 5;
const MIN = 60_000, JOUR = 86_400_000;

/** Questions d'amorçage quand le cours n'a encore aucune carte. */
export const AMORCES = [
  "Qu'as-tu retenu de la dernière séance ?",
  "Qu'est-ce que tu te demandes sur ce chapitre ?",
  "Un mot clé que tu t'attends à entendre ?",
] as const;

/** Créneau d'un cours qui commence dans ≤ 15 min ou a commencé depuis ≤ 5 min (le plus tôt si chevauchement), hors déjà faits ou passés. */
export function creneauAEchauffer<C extends { id: string; debut: string; espaceId?: string }>(
  creneaux: readonly C[], estCours: (espaceId: string) => boolean, maintenant: number,
  ecartes: ReadonlySet<string> = new Set(), avantMin = AVANT_MIN, apresMin = APRES_MIN,
): C | undefined {
  return creneaux
    .filter((c) => c.espaceId && estCours(c.espaceId) && !ecartes.has(c.id))
    .filter((c) => { const d = Date.parse(c.debut); return maintenant >= d - avantMin * MIN && maintenant <= d + apresMin * MIN; })
    .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))[0];
}

/** Rappel prédit (0..1) d'une carte ; inconnue = 0,5 (jamais vue). */
export function rappelPredit(m: Memoire | undefined, maintenant: number): number {
  if (!m) return 0.5;
  return rappel(Math.max(0, (maintenant - Date.parse(m.derniere)) / JOUR), m.stabilite);
}

/**
 * Les 3 questions : cartes du cours, d'abord celles des notes touchées ces 7 derniers jours
 * (la dernière séance), puis les plus fragiles. Ordre stable à état égal.
 */
export function questionsEchauffement<C extends { id: string; noteId: string; espaceId?: string }>(
  cartes: readonly C[], espaceId: string, modifieLe: (noteId: string) => string | undefined,
  etats: Readonly<Record<string, Memoire>>, maintenant: number, n = QUESTIONS_ECHAUFFEMENT,
): C[] {
  const recent = (c: C) => { const m = modifieLe(c.noteId); return m ? maintenant - Date.parse(m) <= 7 * JOUR : false; };
  return cartes
    .filter((c) => c.espaceId === espaceId)
    .map((c, i) => ({ c, i, r: recent(c) ? 0 : 1, p: rappelPredit(etats[c.id], maintenant) }))
    .sort((a, b) => a.r - b.r || a.p - b.p || a.i - b.i)
    .slice(0, n)
    .map((x) => x.c);
}
