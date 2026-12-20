/**
 * Revue de la semaine (C3, J23, ADR 0020). Logique pure : on regarde d'abord ce qui est fait,
 * puis ce qui est à replacer (jamais classé par gravité), puis la semaine suivante.
 * Aucun score, aucune série, aucune tendance : un bilan honnête et bienveillant.
 */
import type { Creneau, Espace, Id, IsoDateTime, JourSemaine, Tache, UniteObjectif } from "./model.js";
import { ajouterJours, collerSemaine, conflits, copier, joursEntre, lundiDe, type FonctionDecalage } from "./planning.js";
import { minutesPlanifiees } from "./rappels.js";

export interface ReglageRevue {
  /** 0 = lundi … 6 = dimanche. */
  jour: JourSemaine;
  /** « HH:MM », heure locale. */
  heure: string;
}

export const REVUE_DEFAUT: ReglageRevue = { jour: 6, heure: "17:00" };
/** Après l'heure de la revue, la carte reste proposée ce temps-là (dimanche 17 h → mercredi 5 h). */
export const FENETRE_REVUE_HEURES = 60;
/** « À replacer » montre ce nombre de lignes, puis « Voir tout ». */
export const LIGNES_A_REPLACER = 5;

const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/**
 * Lundi de la semaine à revoir à cet instant (heure locale), ou null hors de la fenêtre.
 * Ex. réglage dimanche 17 h : dimanche 18 h → cette semaine ; lundi 9 h → la semaine passée.
 */
export function semaineARevoir(date: string, heure: string, r: ReglageRevue = REVUE_DEFAUT): string | null {
  const lundi = lundiDe(date);
  const jour = joursEntre(lundi, date);
  const ecart = (jour - r.jour) * 1440 + minutes(heure) - minutes(r.heure);
  if (ecart >= 0 && ecart < FENETRE_REVUE_HEURES * 60) return lundi;
  if (ecart >= 0) return null;
  // Avant l'heure de cette semaine : peut-être encore dans la fenêtre de la précédente.
  return ecart + 7 * 1440 < FENETRE_REVUE_HEURES * 60 ? ajouterJours(lundi, -7) : null;
}

export interface NoteBilan { creeLe?: IsoDateTime; modifieLe: IsoDateTime }

export interface ContexteRevue {
  lundi: string;
  maintenant: IsoDateTime;
  taches: readonly Tache[];
  creneaux: readonly Creneau[];
  espaces: readonly Espace[];
  notes: readonly NoteBilan[];
  /** Dates des révisions de cartes (journal). */
  revisions: readonly IsoDateTime[];
  /** Séances d'écriture (objectif en mots, J38). */
  ecritures?: readonly { espaceId: Id; date: IsoDateTime; mots: number }[];
  /** Publications (J41). */
  publications?: readonly { espaceId: Id; etape: string; publieeLe?: IsoDateTime }[];
  /** Date locale « AAAA-MM-JJ » d'un instant (fuseau de l'élève). */
  jourLocal: (iso: IsoDateTime) => string;
  nouvelId: () => Id;
  decalage?: FonctionDecalage;
}

export interface ObjectifBilan { espace: Espace; fait: number; objectif: number; unite: UniteObjectif }

export interface BilanSemaine {
  lundi: string;
  faites: Tache[];
  objectifs: ObjectifBilan[];
  revisions: number;
  notes: number;
  /** En retard, ou due sous 7 jours sans assez de temps prévu. Ordre : échéance. */
  aReplacer: Tache[];
  /** Échéances de la semaine suivante. */
  aVenir: Tache[];
  /** Minutes déjà prévues par jour de la semaine suivante (7 valeurs). */
  chargeParJour: number[];
  conflits: Array<{ a: Creneau; b: Creneau }>;
  /** Copies proposées pour la semaine suivante (créneaux faits main, sans doublon). */
  aCopier: Creneau[];
  /** Presque rien de prévu : on propose plutôt « Préparer ta semaine ». */
  premierUsage: boolean;
}

const duree = (c: Pick<Creneau, "debut" | "fin">) => Math.max(0, (Date.parse(c.fin) - Date.parse(c.debut)) / 60000);
const cle = (c: Creneau) => `${c.titre}|${c.espaceId ?? ""}|${c.debut}|${c.fin}`;

export function bilanSemaine(x: ContexteRevue): BilanSemaine {
  const suivant = ajouterJours(x.lundi, 7);
  const dans = (iso: IsoDateTime | undefined, debut: string, fin: string) => {
    if (!iso) return false;
    const j = x.jourLocal(iso);
    return j >= debut && j < fin;
  };
  const cetteSemaine = (iso?: IsoDateTime) => dans(iso, x.lundi, suivant);
  const semaineSuivante = (iso?: IsoDateTime) => dans(iso, suivant, ajouterJours(suivant, 7));
  const racines = x.taches.filter((t) => !t.parentId);
  const ouverte = (t: Tache) => t.etat === "a_faire" || t.etat === "en_cours";
  const now = Date.parse(x.maintenant);

  const faites = racines.filter((t) => t.etat === "fait" && cetteSemaine(t.faiteLe));

  // Objectifs : ce qui a réellement eu lieu (créneau terminé), jamais ce qui était seulement prévu.
  const objectifs: ObjectifBilan[] = x.espaces.filter((e) => e.objectif && !e.archive).map((e) => {
    const passes = x.creneaux.filter((c) => c.espaceId === e.id && cetteSemaine(c.debut) && Date.parse(c.fin) <= now);
    const u = e.objectif!.unite;
    const fait = u === "publications" ? (x.publications ?? []).filter((p) => p.espaceId === e.id && p.etape === "publiee" && cetteSemaine(p.publieeLe)).length
      : u === "mots" ? (x.ecritures ?? []).filter((w) => w.espaceId === e.id && cetteSemaine(w.date)).reduce((s, w) => s + w.mots, 0)
      : u === "minutes" ? passes.reduce((s, c) => s + duree(c), 0) : passes.length;
    return { espace: e, fait, objectif: e.objectif!.valeur, unite: e.objectif!.unite };
  });

  const dans7j = now + 7 * 86400_000;
  const aReplacer = racines.filter((t) => {
    if (!ouverte(t) || !t.echeance) return false;
    const ech = Date.parse(t.echeance);
    if (ech < now) return true;
    if (ech > dans7j) return false;
    // Seul le temps encore à venir compte : une séance passée n'a peut-être pas eu lieu.
    const futurs = x.creneaux.filter((c) => Date.parse(c.fin) > now);
    const prevu = minutesPlanifiees(t, futurs);
    return t.dureeEstimee ? prevu < t.dureeEstimee : prevu === 0;
  }).sort((a, b) => a.echeance!.localeCompare(b.echeance!));

  const aVenir = racines.filter((t) => ouverte(t) && semaineSuivante(t.echeance))
    .sort((a, b) => a.echeance!.localeCompare(b.echeance!));

  const prochains = x.creneaux.filter((c) => semaineSuivante(c.debut));
  const chargeParJour = Array.from({ length: 7 }, (_, i) => {
    const j = ajouterJours(suivant, i);
    return prochains.filter((c) => x.jourLocal(c.debut) === j).reduce((s, c) => s + duree(c), 0);
  });
  const vus = new Set<string>();
  const paires = conflits(prochains, prochains).filter(({ nouveau: a, existant: b }) => {
    const k = [a.id, b.id].sort().join("|");
    if (vus.has(k)) return false;
    vus.add(k);
    return true;
  }).map(({ nouveau: a, existant: b }) => ({ a, b }));

  // Copier : créneaux tapés à la main, hors séances de tâches (liées à une échéance précise).
  const sources = x.creneaux.filter((c) => c.sourceId === "manuel" && !c.tacheId && cetteSemaine(c.debut));
  const pp = copier(sources);
  const existants = new Set(prochains.map(cle));
  const aCopier = pp ? collerSemaine(pp, suivant, x.nouvelId, x.decalage).filter((c) => !existants.has(cle(c))) : [];

  const premierUsage = prochains.length === 0 && sources.length === 0;

  return {
    lundi: x.lundi, faites, objectifs,
    revisions: x.revisions.filter((d) => cetteSemaine(d)).length,
    notes: x.notes.filter((n) => cetteSemaine(n.creeLe ?? n.modifieLe)).length,
    aReplacer, aVenir, chargeParJour, conflits: paires, aCopier, premierUsage,
  };
}

/** « Si [moment], alors [action] » : une ligne facultative, courte, sur une tâche clé (C4). */
export const LONGUEUR_MAX_SI_ALORS = 160;
export function siAlorsValide(s: string): boolean {
  const t = s.trim();
  return t.length > 0 && t.length <= LONGUEUR_MAX_SI_ALORS && !/[\r\n]/.test(t);
}

/**
 * Ébauche de « si… alors » (C4, J31, ADR 0028) : un indice précis relié à une première action.
 * Créneau prévu → « Si c'est mardi 17 h » ; sinon une situation, jamais une heure inventée.
 * L'élève l'utilise ou la modifie ; jamais enregistrée par défaut.
 */
export function suggestionSiAlors(c: { creneau?: { jour: string; heure: string }; echeance?: string; etape?: string }): string {
  const indice = c.creneau
    ? `Si c'est ${c.creneau.jour} ${c.creneau.heure.replace(/^0/, "").replace(":00", " h").replace(":", " h ")}`
    : c.echeance ? `Si je rentre de cours avant ${c.echeance}` : "Si je rentre de cours";
  const action = c.etape?.trim() ? `je commence par « ${c.etape.trim().slice(0, 60)} »` : "je fais les 10 premières minutes";
  return `${indice}, alors ${action}`.slice(0, LONGUEUR_MAX_SI_ALORS);
}
