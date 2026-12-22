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
 * Équilibre de la semaine : minutes par espace (clé « sans_espace » pour le reste).
 * Sert à montrer, sans juger, la place de chaque cours et activité.
 */
export function equilibre(creneaux: readonly Creneau[]): Map<Id | "sans_espace", number> {
  const res = new Map<Id | "sans_espace", number>();
  for (const c of creneaux) {
    const minutes = (Date.parse(c.fin) - Date.parse(c.debut)) / 60_000;
    const cle = c.espaceId ?? "sans_espace";
    res.set(cle, (res.get(cle) ?? 0) + minutes);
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

/**
 * Une vue qui nomme une activité montre aussi ses sous-activités (J48) :
 * « Sport » affiche Basket, Étirements… même si la vue a été créée avant elles.
 */
export function vueEtendue(vue: Vue | null, espaces: readonly Pick<Espace, "id" | "parentId">[]): Vue | null {
  if (!vue) return null;
  const ids = new Set(vue.espaceIds);
  for (const e of espaces) if (e.parentId && ids.has(e.parentId)) ids.add(e.id);
  return ids.size === vue.espaceIds.length ? vue : { ...vue, espaceIds: [...ids] };
}

/** Vue d'un seul espace (et de ses sous-activités), pour filtrer le Planning sans créer de vue. */
export function vueDEspace(e: Pick<Espace, "id" | "nom">, espaces: readonly Pick<Espace, "id" | "parentId">[]): Vue {
  return vueEtendue({ id: `espace:${e.id}`, nom: e.nom, espaceIds: [e.id] }, espaces)!;
}

const MOTS_PRESENCE = /\b(travail|boulot|job|stage|alternance|entreprise|service|cours|école|ecole|lycée|lycee|fac|université|universite|amphi|td|tp)\b/i;

/**
 * Un créneau « de présence » se vit, il ne se démarre pas (J48) : un cours de l'emploi du temps,
 * le travail, le stage. De 11 h à 15 h 30, l'élève EST au travail : pas de bouton « Commencer ».
 * Le sport, l'écriture, une révision restent « à démarrer » (Focus, motivation).
 */
export function estPresence(c: Pick<Creneau, "type" | "titre">, e?: Pick<Espace, "type" | "nom" | "presence">): boolean {
  if (e?.presence !== undefined) return e.presence;
  if (c.type === "cours" || c.type === "entreprise") return true;
  if (c.type === "revision" || c.type === "travail") return false;
  return MOTS_PRESENCE.test(e?.nom ?? c.titre);
}

/** Créneaux visibles dans une vue ; `null` = « Tout ». */
export function filtrerParVue<T extends Pick<Creneau, "espaceId">>(creneaux: readonly T[], vue: Vue | null): T[] {
  if (!vue) return [...creneaux];
  const ids = new Set(vue.espaceIds);
  return creneaux.filter((c) => (c.espaceId ? ids.has(c.espaceId) : vue.inclureSansEspace === true));
}

/* ------------------------------------------------------------------ */
/* Planning à la main : copier, coller, déplacer (J6)                  */
/* ------------------------------------------------------------------ */

/** Nombre de jours entre deux dates civiles « AAAA-MM-JJ » (b − a). */
export function joursEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / JOUR_MS);
}

/** Date civile locale « AAAA-MM-JJ » d'un créneau (telle qu'écrite, sans conversion). */
export function jourDe(iso: IsoDateTime): string {
  return decouper(iso).date;
}

/** Ce que contient le presse-papier : des créneaux et le lundi de leur semaine d'origine. */
export interface PressePapier {
  creneaux: Creneau[];
  lundi: string;
}

export function copier(selection: readonly Creneau[]): PressePapier | null {
  if (!selection.length) return null;
  const premier = [...selection].sort((a, b) => a.debut.localeCompare(b.debut))[0]!;
  return { creneaux: selection.map((c) => ({ ...c })), lundi: lundiDe(jourDe(premier.debut)) };
}

/**
 * Une copie collée est un créneau à part entière, tapé à la main :
 * nouvel id, hors de toute série, source « manuel » (un réimport .ics ne la touche pas).
 */
function copieDe(c: Creneau, jours: number, nouvelId: () => Id, decalage?: FonctionDecalage): Creneau {
  const { serieId: _s, ...reste } = c;
  return { ...reste, id: nouvelId(), sourceId: "manuel", debut: decaler(c.debut, jours, decalage), fin: decaler(c.fin, jours, decalage) };
}

/** Coller sur une semaine : mêmes jours, mêmes heures. */
export function collerSemaine(pp: PressePapier, lundiCible: string, nouvelId: () => Id, decalage?: FonctionDecalage): Creneau[] {
  const jours = joursEntre(pp.lundi, lundiDe(lundiCible));
  return pp.creneaux.map((c) => copieDe(c, jours, nouvelId, decalage));
}

/** Coller sur un jour : le premier jour copié tombe sur `jour`, les écarts entre jours sont gardés. */
export function collerJour(pp: PressePapier, jour: string, nouvelId: () => Id, decalage?: FonctionDecalage): Creneau[] {
  const premier = pp.creneaux.map((c) => jourDe(c.debut)).sort()[0]!;
  const jours = joursEntre(premier, jour);
  return pp.creneaux.map((c) => copieDe(c, jours, nouvelId, decalage));
}

const versMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const versHeure = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Heure murale + minutes, avec passage au jour suivant si besoin. */
function ajouterMinutes(date: string, heure: string, minutes: number): { date: string; heure: string } {
  const total = versMinutes(heure) + minutes;
  const jours = Math.floor(total / 1440);
  return { date: ajouterJours(date, jours), heure: versHeure(((total % 1440) + 1440) % 1440) };
}

/** Durée d'un créneau en minutes (heure murale : 14:00–15:30 = 90, même un jour de changement d'heure). */
export function dureeMinutes(c: Pick<Creneau, "debut" | "fin">): number {
  const d = decouper(c.debut), f = decouper(c.fin);
  return joursEntre(d.date, f.date) * 1440 + versMinutes(f.heure) - versMinutes(d.heure);
}

/**
 * Déplacer un créneau vers une date et une heure murales, durée gardée.
 * Une occurrence déplacée sort de sa série (les autres semaines ne bougent pas).
 */
export function deplacer(c: Creneau, date: string, heure: string, decalage?: FonctionDecalage): Creneau {
  const duree = dureeMinutes(c);
  const fin = ajouterMinutes(date, heure, duree);
  const off = (d: string, h: string) => (decalage ? decalage(d, h) : decouper(c.debut).offset);
  const { serieId: _s, ...reste } = c;
  return { ...reste, debut: `${date}T${heure}:00${off(date, heure)}`, fin: `${fin.date}T${fin.heure}:00${off(fin.date, fin.heure)}` };
}

/** Changer la durée (bord bas tiré), 15 min au minimum. */
export function redimensionner(c: Creneau, dureeMin: number, decalage?: FonctionDecalage): Creneau {
  const d = decouper(c.debut);
  const fin = ajouterMinutes(d.date, d.heure.slice(0, 5), Math.max(15, dureeMin));
  const off = decalage ? decalage(fin.date, fin.heure) : decouper(c.fin).offset;
  const { serieId: _s, ...reste } = c;
  return { ...reste, fin: `${fin.date}T${fin.heure}:00${off}` };
}

/** Aimanter des minutes au pas donné (15 par défaut). */
export const aimanter = (minutes: number, pas = 15) => Math.round(minutes / pas) * pas;

/**
 * Un changement du Planning, réversible. TOUTE modification à la main passe par là
 * (coller, déplacer, supprimer, répéter, placer…), et plus tard les propositions de l'IA :
 * un seul historique, donc « Annuler » fait toujours exactement l'inverse.
 */
export interface Changement {
  libelle: string;
  ajoutes: Creneau[];
  retires: Creneau[];
  modifies: Array<{ avant: Creneau; apres: Creneau }>;
}

export const changement = (libelle: string, p: Partial<Omit<Changement, "libelle">>): Changement => ({
  libelle, ajoutes: p.ajoutes ?? [], retires: p.retires ?? [], modifies: p.modifies ?? [],
});

export function appliquer(creneaux: readonly Creneau[], ch: Changement): Creneau[] {
  const retires = new Set(ch.retires.map((c) => c.id));
  const apres = new Map(ch.modifies.map((m) => [m.apres.id, m.apres]));
  return [...creneaux.filter((c) => !retires.has(c.id)).map((c) => apres.get(c.id) ?? c), ...ch.ajoutes];
}

export function inverser(ch: Changement): Changement {
  return { libelle: ch.libelle, ajoutes: ch.retires, retires: ch.ajoutes, modifies: ch.modifies.map((m) => ({ avant: m.apres, apres: m.avant })) };
}

/**
 * Disposition côte à côte des créneaux qui se chevauchent dans une journée :
 * chaque créneau reçoit une voie `i` parmi `n` (comme dans tout agenda), pour que
 * rien ne soit caché sous un autre.
 */
export function voies(creneaux: readonly Pick<Creneau, "id" | "debut" | "fin">[]): Map<Id, { i: number; n: number }> {
  const tries = [...creneaux].sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut) || Date.parse(b.fin) - Date.parse(a.fin));
  const res = new Map<Id, { i: number; n: number }>();
  let groupe: Array<{ id: Id; i: number }> = [];
  let finsVoies: number[] = [];
  let finGroupe = -Infinity;
  const clore = () => { for (const g of groupe) res.set(g.id, { i: g.i, n: finsVoies.length }); groupe = []; finsVoies = []; };
  for (const c of tries) {
    const d = Date.parse(c.debut), f = Date.parse(c.fin);
    if (d >= finGroupe) clore();
    let i = finsVoies.findIndex((fin) => fin <= d);
    if (i < 0) { i = finsVoies.length; finsVoies.push(f); } else finsVoies[i] = f;
    groupe.push({ id: c.id, i });
    finGroupe = Math.max(finGroupe === -Infinity ? f : finGroupe, f);
  }
  clore();
  return res;
}

/* ---------- Occurrence ou série (R4, J25, ADR 0022) ---------- */

/** Occurrences suivantes d'un créneau de série (même série, qui commencent après lui). */
export function suivantesDeSerie(c: Pick<Creneau, "id" | "debut" | "serieId">, creneaux: readonly Creneau[]): Creneau[] {
  if (!c.serieId) return [];
  const t = Date.parse(c.debut);
  return creneaux.filter((x) => x.serieId === c.serieId && x.id !== c.id && Date.parse(x.debut) > t)
    .sort((a, b) => a.debut.localeCompare(b.debut));
}

/**
 * Étend aux occurrences suivantes un changement fait sur une seule (`apres` null = suppression).
 * Même décalage de jours et d'heure murale, même nouvelle durée, même titre ; les précédentes ne bougent pas.
 * L'occurrence changée et les suivantes forment une nouvelle série (scission), comme dans tout agenda.
 */
export function etendreAuxSuivantes(
  avant: Creneau,
  apres: Creneau | null,
  creneaux: readonly Creneau[],
  nouvelId: () => Id,
  decalage?: FonctionDecalage,
): Changement {
  const suivantes = suivantesDeSerie(avant, creneaux);
  if (!apres) return changement("Supprimé (suivantes)", { retires: suivantes });
  const a = decouper(avant.debut), b = decouper(apres.debut);
  const jours = joursEntre(a.date, b.date);
  const minutes = versMinutes(b.heure) - versMinutes(a.heure);
  const duree = dureeMinutes(apres);
  const serieId = nouvelId();
  const off = (d: string, h: string, iso: string) => (decalage ? decalage(d, h) : decouper(iso).offset);
  const modifies = suivantes.map((s) => {
    const d = decouper(s.debut);
    const debut = ajouterMinutes(ajouterJours(d.date, jours), d.heure.slice(0, 5), minutes);
    const fin = ajouterMinutes(debut.date, debut.heure, duree);
    const n: Creneau = {
      ...s, titre: apres.titre, type: apres.type, serieId,
      debut: `${debut.date}T${debut.heure}:00${off(debut.date, debut.heure, s.debut)}`,
      fin: `${fin.date}T${fin.heure}:00${off(fin.date, fin.heure, s.fin)}`,
    };
    if (apres.espaceId !== undefined) n.espaceId = apres.espaceId; else delete n.espaceId;
    return { avant: s, apres: n };
  });
  const courant = creneaux.find((x) => x.id === apres.id) ?? apres;
  return changement("Changé (suivantes)", { modifies: [{ avant: courant, apres: { ...courant, serieId } }, ...modifies] });
}
