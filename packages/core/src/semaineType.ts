/**
 * Semaine type (R3, J24, ADR 0021) : enregistrer une semaine, l'appliquer sur plusieurs semaines,
 * une sur deux ou en alternance A/B. Pas de lien vivant : les créneaux posés sont indépendants.
 */
import type { Creneau, Id, ModeleSemaine } from "./model.js";
import { ajouterJours, appliquerModele, conflits, lundiDe, type FonctionDecalage } from "./planning.js";

export const MODELES_MAX = 8;
export const SEMAINES_MAX = 16;
export const ELEMENTS_MAX = 200;

/** Créneaux retenus par défaut pour un modèle : faits main, hors séances de tâches. */
export const pourModele = (c: Creneau) => c.sourceId === "manuel" && !c.tacheId;

export interface OptionsApplication {
  /** Un modèle, ou deux pour l'alternance A/B (le premier sur la semaine de départ). */
  modeles: readonly ModeleSemaine[];
  lundi: string;
  semaines: number;
  /** Un seul modèle : une semaine sur deux. Ignoré en alternance (déjà une sur deux chacun). */
  unSurDeux?: boolean;
  vacances?: readonly string[];
  existants: readonly Creneau[];
  nouvelId: () => Id;
  decalage: FonctionDecalage;
}

export interface Application {
  creneaux: Creneau[];
  conflits: Array<{ nouveau: Creneau; existant: Creneau }>;
  /** Lundis sautés (vacances). */
  sautees: string[];
  /** Créneaux identiques déjà présents, non recréés. */
  doublons: number;
  /** Lundi → nom du modèle appliqué. */
  plan: Array<{ lundi: string; modele: string }>;
}

const cle = (c: Pick<Creneau, "titre" | "espaceId" | "debut" | "fin">) => `${c.titre}|${c.espaceId ?? ""}|${Date.parse(c.debut)}|${Date.parse(c.fin)}`;

export function appliquerSemainesTypes(o: OptionsApplication): Application {
  const n = Math.max(1, Math.min(SEMAINES_MAX, Math.floor(o.semaines)));
  const vacances = new Set(o.vacances ?? []);
  const deja = new Set(o.existants.map(cle));
  const alterne = o.modeles.length > 1;
  const pas = !alterne && o.unSurDeux ? 2 : 1;
  const depart = lundiDe(o.lundi);
  const res: Application = { creneaux: [], conflits: [], sautees: [], doublons: 0, plan: [] };
  if (!o.modeles.length) return res;

  for (let k = 0; k < n; k++) {
    const lundi = ajouterJours(depart, 7 * pas * k);
    const modele = o.modeles[alterne ? k % o.modeles.length : 0]!;
    if (vacances.has(lundi)) { res.sautees.push(lundi); continue; }
    res.plan.push({ lundi, modele: modele.nom });
    for (const c of appliquerModele(modele, lundi, { sourceId: "manuel", nouvelId: o.nouvelId, decalage: o.decalage })) {
      const k2 = cle(c);
      if (deja.has(k2)) { res.doublons++; continue; }
      deja.add(k2);
      res.creneaux.push(c);
    }
  }
  res.conflits = conflits(res.creneaux, o.existants);
  return res;
}

/** Modèle suivant pour une alternance : celui qui n'a pas été appliqué en dernier. */
export function modeleSuivant(modeles: readonly ModeleSemaine[], dernier?: Id): ModeleSemaine | undefined {
  if (!modeles.length) return undefined;
  const i = modeles.findIndex((m) => m.id === dernier);
  return i < 0 ? modeles[0] : modeles[(i + 1) % modeles.length];
}

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const TYPES = new Set(["cours", "travail", "revision", "perso", "entreprise", "activite"]);

export function modeleValide(x: unknown): x is ModeleSemaine {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.nom !== "string" || !o.nom.trim() || o.nom.length > 80) return false;
  if (!Array.isArray(o.elements) || o.elements.length > ELEMENTS_MAX) return false;
  return o.elements.every((e: unknown) => {
    if (typeof e !== "object" || e === null) return false;
    const el = e as Record<string, unknown>;
    return Number.isInteger(el.jour) && (el.jour as number) >= 0 && (el.jour as number) <= 6
      && typeof el.debut === "string" && HEURE.test(el.debut) && typeof el.fin === "string" && HEURE.test(el.fin)
      && typeof el.titre === "string" && el.titre.length <= 300 && typeof el.type === "string" && TYPES.has(el.type)
      && (el.espaceId === undefined || typeof el.espaceId === "string");
  });
}
