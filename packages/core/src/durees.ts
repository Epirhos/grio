/**
 * Durées personnelles (P4, J30, ADR 0027) : facteur réel / estimé par type de tâche,
 * appris des tâches faites. L'élève choisit toujours ; rien n'est changé en silence. Logique pure.
 */
export type TypeTache = "devoir" | "expose" | "lecture" | "revision" | "projet" | "tp" | "autre";

export const TYPES_TACHE: Record<TypeTache, string> = {
  devoir: "Devoir, DM", expose: "Exposé, oral", lecture: "Fiche, lecture", revision: "Révision",
  projet: "Projet, rapport", tp: "TP, compte rendu", autre: "Autre",
};
/** Pluriel court pour les phrases (« Tes DM prennent… »). */
export const NOMS_TYPE: Record<TypeTache, string> = {
  devoir: "devoirs", expose: "exposés", lecture: "fiches et lectures", revision: "révisions",
  projet: "projets", tp: "TP", autre: "autres tâches",
};

const MOTS: Array<[TypeTache, RegExp]> = [
  ["tp", /\b(tp|compte[- ]rendu|cr de tp|labo)\b/i],
  ["expose", /\b(expos[ée]|oral|pr[ée]sentation|soutenance|diapo)/i],
  ["projet", /\b(projet|rapport|m[ée]moire|cer|prosit|dossier)\b/i],
  ["revision", /\b(r[ée]vis|r[ée]viser|fiches? de r[ée]vision|pr[ée]parer (le|la|les)? ?(contr[oô]le|ds|examen|partiel|bac))/i],
  ["lecture", /\b(fiche|lecture|lire|r[ée]sum[ée]|chapitre)\b/i],
  ["devoir", /\b(dm|devoir|exercices?|exos?|probl[eè]mes?|dissert|commentaire)\b/i],
];

/** Type déduit du titre ; un type posé par l'élève l'emporte. */
export function typeDeTache(t: { titre: string; typeTache?: TypeTache }): TypeTache {
  if (t.typeTache) return t.typeTache;
  return MOTS.find(([, r]) => r.test(t.titre))?.[0] ?? "autre";
}

export const ECHANTILLON_MIN = 3;
export const ECHANTILLON_MAX = 10;
export const FACTEUR_MIN = 0.5;
export const FACTEUR_MAX = 3;

export interface FacteurDuree { facteur: number; n: number; manuel: boolean }

const mediane = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
const arrondi = (x: number) => Math.round(Math.min(FACTEUR_MAX, Math.max(FACTEUR_MIN, x)) * 10) / 10;

export const APPLIQUER_DES = 5;
type TacheDuree = { titre: string; typeTache?: TypeTache; espaceId?: string; etat: string; dureeEstimee?: number; dureeReelle?: number; faiteLe?: string };

/** Mesure utilisable : réel ≥ 5 min et ≥ 20 % de l'estimé (sinon, focus abandonné). */
export const mesureFiable = (t: TacheDuree) =>
  t.etat === "fait" && !!t.dureeEstimee && !!t.dureeReelle && t.dureeEstimee > 0 && t.dureeReelle >= 5 && t.dureeReelle >= 0.2 * t.dureeEstimee;

/**
 * Facteurs : par type (`devoir`) et par cours + type (`maths|devoir`). Médiane de réel / estimé sur les
 * 10 dernières mesures fiables, à partir de 3 ; borné ×0,5–×3, arrondi au dixième. `depuis` : historique effacé avant.
 * Un facteur posé à la main (par type) l'emporte.
 */
export function facteursDurees(
  taches: readonly TacheDuree[], manuels: Partial<Record<TypeTache, number>> = {}, depuis = "",
): Record<string, FacteurDuree> {
  const groupes = new Map<string, Array<{ r: number; quand: string }>>();
  const pousser = (k: string, x: { r: number; quand: string }) => groupes.set(k, [...(groupes.get(k) ?? []), x]);
  for (const t of taches) {
    if (!mesureFiable(t) || (depuis && (t.faiteLe ?? "") < depuis)) continue;
    const k = typeDeTache(t), x = { r: t.dureeReelle! / t.dureeEstimee!, quand: t.faiteLe ?? "" };
    pousser(k, x);
    if (t.espaceId) pousser(`${t.espaceId}|${k}`, x);
  }
  const res: Record<string, FacteurDuree> = {};
  for (const [k, l] of groupes) {
    const recents = l.sort((a, b) => b.quand.localeCompare(a.quand)).slice(0, ECHANTILLON_MAX);
    if (recents.length >= ECHANTILLON_MIN) res[k] = { facteur: arrondi(mediane(recents.map((x) => x.r))), n: recents.length, manuel: false };
  }
  for (const [k, f] of Object.entries(manuels) as Array<[TypeTache, number]>) {
    if (typeof f === "number" && f > 0) {
      res[k] = { facteur: arrondi(f), n: res[k]?.n ?? 0, manuel: true };
      for (const cle of Object.keys(res)) if (cle.endsWith(`|${k}`)) delete res[cle];
    }
  }
  return res;
}

/** Facteur d'une tâche : cours + type s'il existe, sinon le type. */
export function facteurPour(t: { titre: string; typeTache?: TypeTache; espaceId?: string }, f: Readonly<Record<string, FacteurDuree>>): FacteurDuree | undefined {
  const k = typeDeTache(t);
  return (t.espaceId ? f[`${t.espaceId}|${k}`] : undefined) ?? f[k];
}

/** « 1 h 25 », « 45 min ». */
export const enClair = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`);

/** Durée ajustée, arrondie à 5 min. Facteur ~1 (0,9–1,1) : on ne propose rien. */
export function dureeAjustee(estimee: number, f: FacteurDuree | undefined): number | null {
  if (!f || Math.abs(f.facteur - 1) < 0.15) return null;
  return Math.max(5, Math.round((estimee * f.facteur) / 5) * 5);
}
