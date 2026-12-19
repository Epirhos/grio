/**
 * Tâches (J8) : sous-tâches en arbre, avancement, dépendances, groupes par échéance.
 * Bienveillant mais honnête : une dépendance SIGNALE, elle n'empêche jamais de cocher.
 */
import type { Creneau, Id, Tache } from "./model.js";

const vivante = (t: Tache) => t.etat !== "abandonne";

export function enfants(taches: readonly Tache[], id: Id): Tache[] {
  return taches.filter((t) => t.parentId === id && vivante(t));
}

/** Tous les descendants (enfants, petits-enfants…), sans boucle même sur des données abîmées. */
export function descendants(taches: readonly Tache[], id: Id): Tache[] {
  const res: Tache[] = [];
  const vus = new Set<Id>([id]);
  const pile = [id];
  while (pile.length) {
    const p = pile.pop()!;
    for (const t of taches) if (t.parentId === p && !vus.has(t.id)) { vus.add(t.id); res.push(t); pile.push(t.id); }
  }
  return res;
}

/** Racine de l'arbre d'une tâche (la tâche « principale » affichée dans les listes). */
export function racine(taches: readonly Tache[], id: Id): Tache | undefined {
  const parId = new Map(taches.map((t) => [t.id, t]));
  let t = parId.get(id);
  const vus = new Set<Id>();
  while (t?.parentId && parId.has(t.parentId) && !vus.has(t.id)) { vus.add(t.id); t = parId.get(t.parentId); }
  return t;
}

/**
 * Avancement : feuilles faites / feuilles (abandonnées exclues).
 * Sans sous-tâche, `null` : la coche de la tâche suffit.
 */
export function avancement(taches: readonly Tache[], id: Id): { faites: number; total: number } | null {
  const sous = descendants(taches, id).filter(vivante);
  if (!sous.length) return null;
  const feuilles = sous.filter((t) => !sous.some((x) => x.parentId === t.id));
  return { faites: feuilles.filter((t) => t.etat === "fait").length, total: feuilles.length };
}

/** Tâches pas encore faites dont celle-ci dépend (vide = libre). */
export function bloquantes(taches: readonly Tache[], t: Pick<Tache, "dependances">): Tache[] {
  return t.dependances.map((d) => taches.find((x) => x.id === d)).filter((x): x is Tache => !!x && x.etat !== "fait" && vivante(x));
}

/** Ajouter « `id` après `dep` » créerait-il une boucle (dep dépend déjà, même indirectement, de id) ? */
export function creeraitCycle(taches: readonly Tache[], id: Id, dep: Id): boolean {
  if (id === dep) return true;
  const parId = new Map(taches.map((t) => [t.id, t]));
  const vus = new Set<Id>();
  const pile = [dep];
  while (pile.length) {
    const c = pile.pop()!;
    if (c === id) return true;
    if (vus.has(c)) continue;
    vus.add(c);
    pile.push(...(parId.get(c)?.dependances ?? []));
  }
  return false;
}

/** Profondeur maximale d'un arbre de tâches : la tâche + 2 niveaux de sous-tâches. */
export const PROFONDEUR_MAX = 3;

/** Niveau d'une tâche : 1 = tâche principale. */
export function niveau(taches: readonly Tache[], id: Id): number {
  const parId = new Map(taches.map((t) => [t.id, t]));
  let n = 1;
  let t = parId.get(id);
  while (t?.parentId && parId.has(t.parentId) && n < 50) { n++; t = parId.get(t.parentId); }
  return n;
}

/** Hauteur du sous-arbre (1 = sans sous-tâche). */
function hauteur(taches: readonly Tache[], id: Id): number {
  const e = taches.filter((t) => t.parentId === id);
  return 1 + (e.length ? Math.max(...e.map((x) => hauteur(taches, x.id))) : 0);
}

/**
 * Une tâche peut-elle devenir sous-tâche de `parent` : pas d'elle-même ni d'un de ses
 * descendants, et sans dépasser 3 niveaux.
 */
export function peutRattacher(taches: readonly Tache[], id: Id, parent: Id): boolean {
  if (id === parent || descendants(taches, id).some((t) => t.id === parent)) return false;
  return niveau(taches, parent) + hauteur(taches, id) <= PROFONDEUR_MAX;
}

/** Sous-tâches triées (ordre, puis ordre de création). */
export function enfantsTries(taches: readonly Tache[], id: Id): Tache[] {
  return enfants(taches, id).sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
}

/**
 * Fin estimée d'une tâche : la fin de sa dernière séance planifiée (elle et ses sous-tâches),
 * sinon son échéance, sinon inconnue.
 */
export function finEstimee(taches: readonly Tache[], creneaux: readonly Creneau[], id: Id): string | undefined {
  const ids = new Set([id, ...descendants(taches, id).map((t) => t.id)]);
  const fins = creneaux.filter((c) => c.tacheId && ids.has(c.tacheId)).map((c) => c.fin).sort((a, b) => Date.parse(a) - Date.parse(b));
  return fins.at(-1) ?? taches.find((t) => t.id === id)?.echeance;
}

/** Instant avant lequel il ne faut pas placer de séance : la plus tardive des fins estimées des bloquantes. */
export function pasAvant(taches: readonly Tache[], creneaux: readonly Creneau[], t: Pick<Tache, "dependances">): string | undefined {
  const fins = bloquantes(taches, t).map((b) => finEstimee(taches, creneaux, b.id)).filter((x): x is string => !!x);
  return fins.sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
}

export type GroupeTache = "passee" | "semaine" | "plus_tard" | "sans_echeance" | "faite";

/** Groupe d'une tâche principale. `finSemaine` : instant ISO de fin de la fenêtre « cette semaine ». */
export function groupeDe(t: Tache, maintenant: string, finSemaine: string): GroupeTache {
  if (t.etat === "fait") return "faite";
  if (!t.echeance) return "sans_echeance";
  if (Date.parse(t.echeance) < Date.parse(maintenant)) return "passee";
  return Date.parse(t.echeance) <= Date.parse(finSemaine) ? "semaine" : "plus_tard";
}

export interface Retrait {
  taches: Tache[];
  creneaux: Creneau[];
  /** Tâches retirées (ou laissées tomber). */
  retirees: Tache[];
  /** Séances À VENIR retirées ; les séances passées restent (c'est du travail fait). */
  creneauxRetires: Creneau[];
  /** Tâches qui en dépendaient et sont maintenant libres. */
  liberees: Tache[];
}

function retirer(taches: readonly Tache[], creneaux: readonly Creneau[], id: Id, maintenant: string, garder: boolean): Retrait {
  const ids = new Set([id, ...descendants(taches, id).map((t) => t.id)]);
  const avenir = (c: Creneau) => !!c.tacheId && ids.has(c.tacheId) && Date.parse(c.fin) > Date.parse(maintenant);
  const liberees: Tache[] = [];
  const restantes = taches.flatMap((t): Tache[] => {
    if (ids.has(t.id)) return garder ? [t.etat === "fait" ? t : { ...t, etat: "abandonne" }] : [];
    if (!t.dependances.some((d) => ids.has(d))) return [t];
    const libre = { ...t, dependances: t.dependances.filter((d) => !ids.has(d)) };
    liberees.push(libre);
    return [libre];
  });
  return {
    taches: restantes,
    creneaux: creneaux.filter((c) => !avenir(c)),
    retirees: taches.filter((t) => ids.has(t.id)),
    creneauxRetires: creneaux.filter(avenir),
    liberees,
  };
}

/** Supprimer vraiment (avec les sous-tâches). Séances passées gardées, séances à venir retirées. */
export function supprimerTache(taches: readonly Tache[], creneaux: readonly Creneau[], id: Id, maintenant: string): Retrait {
  return retirer(taches, creneaux, id, maintenant, false);
}

/** « Laisser tomber » : la tâche reste dans l'historique, sort des listes, libère ce qui en dépendait. */
export function laisserTomber(taches: readonly Tache[], creneaux: readonly Creneau[], id: Id, maintenant: string): Retrait {
  return retirer(taches, creneaux, id, maintenant, true);
}
