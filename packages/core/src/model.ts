/**
 * Modèle de données de Grio.
 * Documentation : docs/03-architecture/modele-donnees.md
 *
 * Principe : tout s'accroche à la Notion.
 */

export type Id = string;
/** Date-heure ISO 8601, ex. "2027-01-14T10:15:00+01:00". */
export type IsoDateTime = string;

export interface Cursus {
  id: Id;
  nom: string;
  ecole?: string;
  annee?: string;
}

export interface UE {
  id: Id;
  cursusId: Id;
  nom: string;
  /** Couleur d'affichage (hex). */
  couleur?: string;
}

export type TypeSequence = "prosit" | "td" | "chapitre" | "workshop" | "projet";

export interface Sequence {
  id: Id;
  ueId: Id;
  type: TypeSequence;
  titre: string;
  debut?: IsoDateTime;
  fin?: IsoDateTime;
}

export interface Seance {
  id: Id;
  sequenceId?: Id;
  ueId?: Id;
  debut: IsoDateTime;
  fin: IsoDateTime;
  lieu?: string;
  notionIds: Id[];
}

export interface Notion {
  id: Id;
  ueId: Id;
  titre: string;
  /** Rétention estimée, 0 à 1 (voir maitrise.ts). */
  maitrise: number;
  derniereRevision?: IsoDateTime;
}

export type Origine = "eleve" | "ia" | "tiers";

export interface Note {
  id: Id;
  /** Chemin relatif du fichier Markdown dans le coffre. */
  chemin: string;
  titre: string;
  notionIds: Id[];
  seanceId?: Id;
  creeLe: IsoDateTime;
  modifieLe: IsoDateTime;
  origine: Origine;
  /** Jamais exposée au MCP. */
  privee?: boolean;
}

export type EtatTache = "a_faire" | "en_cours" | "fait" | "abandonne";

export interface Tache {
  id: Id;
  titre: string;
  parentId?: Id;
  /** Ids des tâches à terminer avant celle-ci. */
  dependances: Id[];
  echeance?: IsoDateTime;
  /** Minutes. */
  dureeEstimee?: number;
  /** Minutes réellement passées (planificateur honnête). */
  dureeReelle?: number;
  etat: EtatTache;
  notionIds: Id[];
  sequenceId?: Id;
  espaceId?: Id;
  assignees: string[];
  /** Ordre parmi les sœurs (sous-tâches), croissant. */
  ordre?: number;
  /** Moment où la tâche est passée à « fait » (revue de la semaine). */
  faiteLe?: IsoDateTime;
  /** Intention « si… alors » écrite par l'élève (C4), facultative. */
  siAlors?: string;
  /** Type posé par l'élève (P4) ; absent = déduit du titre. */
  typeTache?: import("./durees.js").TypeTache;
  /** Durée déjà corrigée par l'élève avec son facteur (P4) : le planning ne l'ajuste pas une 2e fois. */
  dureeCorrigee?: boolean;
}

export type TypeCreneau =
  | "cours"
  | "travail"
  | "revision"
  | "perso"
  | "entreprise"
  /** Activité d'un espace « activité » (sport, création, projet…). */
  | "activite";

export interface Creneau {
  id: Id;
  debut: IsoDateTime;
  fin: IsoDateTime;
  type: TypeCreneau;
  titre: string;
  sourceId: Id;
  seanceId?: Id;
  tacheId?: Id;
  espaceId?: Id;
  /** Créneau produit par une répétition : id de la série commune. */
  serieId?: Id;
}

export interface SourceAgenda {
  id: Id;
  type: "ical" | "fichier" | "manuel";
  nom: string;
  /** URL iCal. Jamais de mot de passe stocké. */
  url?: string;
  couleur?: string;
}

export interface Terme {
  id: Id;
  mot: string;
  definition: string;
  noteSourceId: Id;
}

/** État FSRS d'une carte. */
export interface EtatFsrs {
  stabilite: number;
  difficulte: number;
  echeance: IsoDateTime;
  derniereRevision?: IsoDateTime;
}

export interface Carte {
  id: Id;
  notionId: Id;
  noteId: Id;
  recto: string;
  verso: string;
  fsrs?: EtatFsrs;
}

/** 1 = oublié, 2 = difficile, 3 = correct, 4 = facile. */
export type NoteRevision = 1 | 2 | 3 | 4;

export interface Revision {
  id: Id;
  carteId: Id;
  date: IsoDateTime;
  note: NoteRevision;
}

export interface ParkingIdee {
  id: Id;
  texte: string;
  creeLe: IsoDateTime;
  sessionFocusId: Id;
}

export interface AccesIA {
  id: Id;
  assistant: string;
  outil: string;
  portee: string;
  date: IsoDateTime;
  annule?: boolean;
}

/* ---------- Espaces : les cours ET les activités ---------- */

/**
 * Un espace regroupe notes, tâches et créneaux d'un même domaine.
 * Une matière est un espace ; un sport, un compte de réseau social,
 * un projet personnel ou l'écriture aussi. Même structure, même app.
 */
/** Un cours (point plein) ou une activité (anneau) : la seule distinction utile à l'élève. */
export type TypeEspace = "matiere" | "activite";

/** Ce que Grio sait mesurer à partir du Planning : nombre de créneaux ou temps passé. */
export type UniteObjectif = "seances" | "minutes" | "mots" | "publications";

/** Séance d'écriture (J38) : mots ajoutés pendant un focus, sans aucun extrait de texte. */
export interface SeanceEcriture { id: Id; espaceId: Id; date: IsoDateTime; mots: number; hlc?: string; sync?: string }

/** Objectif hebdomadaire facultatif, jamais punitif. */
export interface ObjectifHebdo {
  unite: UniteObjectif;
  valeur: number;
}

export interface Espace {
  id: Id;
  nom: string;
  type: TypeEspace;
  couleur?: string;
  /** Nom d'icône Lucide. */
  icone?: string;
  /** Pour une matière : l'UE correspondante. */
  ueId?: Id;
  objectif?: ObjectifHebdo;
  /** Archivé = masqué sans perdre l'historique (fin de saison, pause). */
  archive?: boolean;
  /** Activité qui suit des publications (J41). Désactiver masque tout sans rien effacer. */
  publications?: boolean;
  /** Sous-activité (J47) : rattachée à une activité (un seul niveau), ex. Sport › Basket. */
  parentId?: Id;
  /**
   * Activité « de présence » (J48) : travail, stage, alternance… On y est de telle à telle heure,
   * on ne la « commence » pas. Absent : Grio devine d'après le nom (`estPresence`).
   */
  presence?: boolean;
}

/**
 * Vue du Planning créée par l'élève (« Alternance », « Sport », « Semaine chargée »).
 * Ce n'est pas un conteneur : un créneau appartient à un espace, jamais à une vue.
 * Une vue est seulement un regroupement nommé d'espaces, donc un filtre (ADR 0004).
 */
export interface Vue {
  id: Id;
  nom: string;
  espaceIds: Id[];
  /** Garder aussi les créneaux sans espace (ex. événements importés non classés). */
  inclureSansEspace?: boolean;
}

/* Publications : voir publications.ts (J41). */

/* ---------- Semaine type ---------- */

/** Heure locale « HH:MM ». */
export type HeureLocale = string;

/** 0 = lundi … 6 = dimanche. */
export type JourSemaine = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ElementModele {
  jour: JourSemaine;
  debut: HeureLocale;
  fin: HeureLocale;
  titre: string;
  type: TypeCreneau;
  espaceId?: Id;
}

/** Une semaine enregistrée pour être réappliquée (« Semaine type A »). */
export interface ModeleSemaine {
  id: Id;
  nom: string;
  elements: ElementModele[];
}
