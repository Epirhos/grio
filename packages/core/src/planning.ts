import type {
  Creneau,
  ElementModele,
  Espace,
  HeureLocale,
  Vue,
  Id,
  IsoDateTime,
  JourSemaine,
  ModeleSemaine,
  TypeEspace,
} from "./model.js";

/**
 * Répétition de semaines.
 *
 * Les élèves ont des semaines très semblables : on copie une semaine entière,
 * ou seulement quelques créneaux, sur une ou plusieurs semaines.
 *
 * On raisonne en **heure locale murale** : « mardi 14:00 » reste « mardi 14:00 »
 * après un changement d'heure. Le décalage UTC de chaque date produite est
 * recalculé par `decalage` (par défaut : celui du créneau d'origine, ce qui
 * convient tant qu'aucun changement d'heure n'est traversé ; l'app fournit le
 * vrai fuseau via Intl).
 */

const JOUR_MS = 86_400_000;

/** Découpe « 2027-01-12T14:00:00+01:00 » en date, heure et décalage. */
function decouper(iso: IsoDateTime): { date: string; heure: string; offset: string } {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2})?)(Z|[+-]\d{2}:\d{2})?$/.exec(iso);
  if (!m) throw new Error(`Date ISO invalide : ${iso}`);
  return { date: m[1]!, heure: m[2]!, offset: m[3] ?? "" };
}

/** Ajoute des jours à une date civile « AAAA-MM-JJ » (calcul en UTC, sans fuseau). */
export function ajouterJours(date: string, jours: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + jours * JOUR_MS;
  return new Date(t).toISOString().slice(0, 10);
}

/** Décalage UTC à appliquer à une date-heure locale donnée, ex. « +01:00 ». */
export type FonctionDecalage = (dateLocale: string, heureLocale: string) => string;

function decaler(iso: IsoDateTime, jours: number, decalage?: FonctionDecalage): IsoDateTime {
  const { date, heure, offset } = decouper(iso);
  const nouvelleDate = ajouterJours(date, jours);
  const off = decalage ? decalage(nouvelleDate, heure) : offset;
  return `${nouvelleDate}T${heure}${off}`;
}

export interface OptionsRepetition {
  /** Nombre de répétitions après la semaine d'origine (1 = la semaine suivante). */
  repetitions: number;
  /** 1 = chaque semaine, 2 = une semaine sur deux… */
  intervalle?: number;
  /** Semaines à sauter (vacances), par date du lundi « AAAA-MM-JJ ». */
  semainesExclues?: readonly string[];
  decalage?: FonctionDecalage;
  /** Générateur d'identifiants (injecté pour rester pur et testable). */
  nouvelId: () => Id;
}

/** Lundi « AAAA-MM-JJ » de la semaine contenant la date civile donnée. */
export function lundiDe(date: string): string {
  const jour = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = dimanche
  const depuisLundi = (jour + 6) % 7;
  return ajouterJours(date, -depuisLundi);
}

/**
 * Copie des créneaux (une semaine entière ou une sélection) sur les semaines suivantes.
 * Chaque créneau d'origine reçoit un `serieId` partagé avec ses copies, pour pouvoir
 * ensuite modifier ou supprimer « cette occurrence » ou « toute la série ».
 */
export function repeterCreneaux(
  selection: readonly Creneau[],
  options: OptionsRepetition,
): { origines: Creneau[]; copies: Creneau[] } {
  const pas = Math.max(1, options.intervalle ?? 1);
  const exclues = new Set(options.semainesExclues ?? []);
  const origines: Creneau[] = [];
  const copies: Creneau[] = [];

  for (const c of selection) {
    const serieId = c.serieId ?? options.nouvelId();
    origines.push({ ...c, serieId });
    for (let k = 1; k <= options.repetitions; k++) {
      const jours = 7 * pas * k;
      const debut = decaler(c.debut, jours, options.decalage);
      if (exclues.has(lundiDe(decouper(debut).date))) continue;
      copies.push({
        ...c,
        id: options.nouvelId(),
        serieId,
        debut,
        fin: decaler(c.fin, jours, options.decalage),
      });
    }
  }
  return { origines, copies };
}

/** Deux créneaux se chevauchent-ils ? (bornes ouvertes : 10–11 et 11–12 ne se chevauchent pas) */
export function chevauchent(a: Pick<Creneau, "debut" | "fin">, b: Pick<Creneau, "debut" | "fin">): boolean {
  return Date.parse(a.debut) < Date.parse(b.fin) && Date.parse(b.debut) < Date.parse(a.fin);
}

/**
 * Conflits entre des créneaux à ajouter et l'existant. On **signale**, on ne supprime
 * rien : l'élève décide (garder les deux, décaler, ignorer cette semaine).
 */
export function conflits(
  nouveaux: readonly Creneau[],
  existants: readonly Creneau[],
): Array<{ nouveau: Creneau; existant: Creneau }> {
  const res: Array<{ nouveau: Creneau; existant: Creneau }> = [];
  for (const n of nouveaux) for (const e of existants) if (e.id !== n.id && chevauchent(n, e)) res.push({ nouveau: n, existant: e });
  return res;
}

/** Enregistre des créneaux comme semaine type (heures locales murales, jour de la semaine). */
export function versModele(creneaux: readonly Creneau[], nom: string, id: Id): ModeleSemaine {
  const elements: ElementModele[] = creneaux.map((c) => {
    const d = decouper(c.debut);
    const f = decouper(c.fin);
    const jour = ((new Date(`${d.date}T00:00:00Z`).getUTCDay() + 6) % 7) as JourSemaine;
    const el: ElementModele = { jour, debut: d.heure.slice(0, 5), fin: f.heure.slice(0, 5), titre: c.titre, type: c.type };
    if (c.espaceId !== undefined) el.espaceId = c.espaceId;
    return el;
  });
  return { id, nom, elements };
}

/** Applique une semaine type à la semaine qui commence le lundi donné. */
export function appliquerModele(
  modele: ModeleSemaine,
  lundi: string,
  options: { sourceId: Id; nouvelId: () => Id; decalage: FonctionDecalage },
): Creneau[] {
  const iso = (jour: JourSemaine, h: HeureLocale) => {
    const date = ajouterJours(lundi, jour);
    const heure = `${h}:00`;
    return `${date}T${heure}${options.decalage(date, heure)}`;
  };
  return modele.elements.map((e) => {
    const c: Creneau = {
      id: options.nouvelId(),
      debut: iso(e.jour, e.debut),
      fin: iso(e.jour, e.fin),
      type: e.type,
      titre: e.titre,
      sourceId: options.sourceId,
    };
    if (e.espaceId !== undefined) c.espaceId = e.espaceId;
    return c;
  });
}

/**
 * Équilibre de la semaine : minutes par type d'espace (cours, sport, création…).
 * Sert à montrer, sans juger, la place des activités.
 */
export function equilibre(
  creneaux: readonly Creneau[],
  espaces: readonly Espace[],
): Record<TypeEspace | "sans_espace", number> {
  const res: Record<TypeEspace | "sans_espace", number> = {
    matiere: 0, sport: 0, creation: 0, reseau_social: 0, projet: 0, ecriture: 0, autre: 0, sans_espace: 0,
  };
  const parId = new Map(espaces.map((e) => [e.id, e]));
  for (const c of creneaux) {
    const minutes = (Date.parse(c.fin) - Date.parse(c.debut)) / 60_000;
    const type = c.espaceId ? parId.get(c.espaceId)?.type : undefined;
    res[type ?? (c.type === "cours" ? "matiere" : "sans_espace")] += minutes;
  }
  return res;
}

/**
 * Vues fournies d'office, calculées à partir des espaces : « Cours » (matières)
 * et « Activités » (tout le reste). « Tout » n'est pas une vue : c'est l'absence de filtre.
 */
export function vuesParDefaut(espaces: readonly Espace[]): Vue[] {
  const actifs = espaces.filter((e) => !e.archive);
  return [
    { id: "cours", nom: "Cours", espaceIds: actifs.filter((e) => e.type === "matiere").map((e) => e.id) },
    { id: "activites", nom: "Activités", espaceIds: actifs.filter((e) => e.type !== "matiere").map((e) => e.id) },
  ];
}

/** Créneaux visibles dans une vue ; `null` = « Tout ». */
export function filtrerParVue<T extends Pick<Creneau, "espaceId">>(creneaux: readonly T[], vue: Vue | null): T[] {
  if (!vue) return [...creneaux];
  const ids = new Set(vue.espaceIds);
  return creneaux.filter((c) => (c.espaceId ? ids.has(c.espaceId) : vue.inclureSansEspace === true));
}
