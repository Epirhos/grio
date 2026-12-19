/**
 * FSRS-5 (Free Spaced Repetition Scheduler), poids par défaut, calcul local.
 * Référence : open-spaced-repetition, « The Algorithm » (FSRS-5).
 * Notes : 1 = Oublié, 2 = Difficile, 3 = Bien, 4 = Facile.
 */
export type NoteFsrs = 1 | 2 | 3 | 4;

export const POIDS_FSRS5 = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81; // 0.9^(1/DECAY) − 1 : R = 90 % quand t = S
const JOUR = 86_400_000;

export interface Memoire {
  /** Stabilité, en jours : délai au bout duquel le rappel tombe à 90 %. */
  stabilite: number;
  /** Difficulté, de 1 à 10. */
  difficulte: number;
  derniere: string;
  echeance: string;
  revisions: number;
  oublis: number;
}

const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const w = POIDS_FSRS5;

/** Probabilité de se souvenir après `jours` pour une stabilité `s`. */
export const rappel = (jours: number, s: number) => Math.pow(1 + FACTOR * (jours / s), DECAY);

/** Intervalle (jours) pour atteindre la rétention visée. */
export function intervalle(s: number, retention = 0.9): number {
  return (s / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
}

const d0 = (g: NoteFsrs) => borne(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);

function nouvelleDifficulte(d: number, g: NoteFsrs): number {
  const delta = -w[6] * (g - 3);
  const amortie = d + (delta * (10 - d)) / 9;
  return borne(w[7] * d0(4) + (1 - w[7]) * amortie, 1, 10);
}

function stabiliteRappel(d: number, s: number, r: number, g: NoteFsrs): number {
  const penalite = g === 2 ? w[15] : 1;
  const bonus = g === 4 ? w[16] : 1;
  return s * (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * penalite * bonus + 1);
}

function stabiliteOubli(d: number, s: number, r: number): number {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  return Math.min(sf, s);
}

/** Jours entiers (≥ 1) avant la prochaine révision. */
function jours(s: number, retention: number, maxJours: number): number {
  return borne(Math.round(intervalle(s, retention)), 1, maxJours);
}

/**
 * Réviser une carte. `etat` absent = première fois. `maintenant` ISO.
 * Oublié : la carte revient le lendemain (et l'app la remontre en fin de séance).
 */
export function reviser(etat: Memoire | undefined, g: NoteFsrs, maintenant: string, retention = 0.9, maxJours = 365): Memoire {
  const t = Date.parse(maintenant);
  let s: number, d: number;
  if (!etat) {
    s = w[g - 1]!;
    d = d0(g);
  } else {
    const ecoule = Math.max(0, (t - Date.parse(etat.derniere)) / JOUR);
    d = nouvelleDifficulte(etat.difficulte, g);
    if (ecoule < 1) {
      // Même jour : formule court terme de FSRS-5.
      s = etat.stabilite * Math.exp(w[17] * (g - 3 + w[18]));
    } else {
      const r = rappel(ecoule, etat.stabilite);
      s = g === 1 ? stabiliteOubli(etat.difficulte, etat.stabilite, r) : stabiliteRappel(etat.difficulte, etat.stabilite, r, g);
    }
  }
  s = Math.max(0.01, s);
  const n = g === 1 ? 1 : jours(s, retention, maxJours);
  return {
    stabilite: s, difficulte: d, derniere: maintenant,
    echeance: new Date(t + n * JOUR).toISOString(),
    revisions: (etat?.revisions ?? 0) + 1,
    oublis: (etat?.oublis ?? 0) + (g === 1 ? 1 : 0),
  };
}

/** Aperçu des 4 choix : nombre de jours avant la prochaine révision. */
export function apercu(etat: Memoire | undefined, maintenant: string, retention = 0.9): Record<NoteFsrs, number> {
  const res = {} as Record<NoteFsrs, number>;
  for (const g of [1, 2, 3, 4] as const) {
    const m = reviser(etat, g, maintenant, retention);
    res[g] = Math.round((Date.parse(m.echeance) - Date.parse(maintenant)) / JOUR);
  }
  return res;
}
