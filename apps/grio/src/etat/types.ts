import type { Agenda, Planche, Publication, SeanceEcriture, ModeleSemaine, SiteEpingle, Abonnement, Affichage, Identite, Alias, Creneau, EntreeJournal, Horloge, Tombe, EtatTache, Espace, Id, IsoDateTime, Tache, Vue, Changement } from "@grio/core";

/**
 * Couleurs d'espace : uniquement les clés des tokens `--subject-*`.
 * Jamais de couleur en dur (règle du projet).
 */
/** Ordre = ordre d'attribution automatique : les teintes les plus distinctes d'abord. */
export const COULEURS = ["blue", "amber", "green", "rose", "violet", "teal", "orange", "indigo", "lime", "fuchsia", "cyan", "slate"] as const;
export type CleCouleur = (typeof COULEURS)[number];
export const couleurCss = (cle: string | undefined) =>
  `var(--subject-${COULEURS.includes(cle as CleCouleur) ? cle : "blue"})`;

/**
 * Note du jalon J1 : texte brut stocké localement. Au jalon J2, elle devient un
 * fichier Markdown du coffre (modèle `Note` de @grio/core) et l'éditeur passe à TipTap.
 */
export interface NoteBrouillon {
  id: Id;
  /** Facultatif : vide = première ligne du texte (voir `titreDeNote`). */
  titre: string;
  /** Absent = « À ranger ». */
  espaceId?: Id;
  texte: string;
  modifieLe: IsoDateTime;
  creeLe?: IsoDateTime;
  /** Créneau en cours quand la note a été prise. */
  creneauId?: Id;
  /** Privée : jamais transmise à un assistant IA. */
  privee?: boolean;
  /** Page web gardée (J32) : adresse d'origine. Contenu tiers, privée par défaut. */
  sourceWeb?: string;
  /** Titre rempli par Grio à la fermeture (J46), tant que l'élève ne l'a pas écrit. */
  titreAuto?: boolean;
  /** Cours seulement proposé par Grio (créneau en cours), pas encore choisi par l'élève. Non écrit sur le disque. */
  propose?: boolean;
}

export interface Etat {
  version: 1;
  espaces: Espace[];
  creneaux: Creneau[];
  taches: Tache[];
  vues: Vue[];
  notes: NoteBrouillon[];
  /** Lundis « AAAA-MM-JJ » des semaines de vacances (sautées par Répéter). */
  vacances: string[];
  /** Phrase « où tu en étais », écrite à la fin d'une séance. */
  reprise: string;
  theme: "light" | "dark";
  /** Données de démonstration : un bandeau propose de repartir de zéro. */
  demo?: boolean;
  /** Préférences de journée, utilisées par « Placer pour moi ». */
  preferences?: Preferences;
  /** Journal de révision, en ajout seul (ADR 0007) : l'état FSRS se recalcule en le rejouant. */
  journal?: EntreeJournal[];
  /** Cartes dont la question a été retouchée : ancien id → nouvel id (ajout seul). */
  alias?: Alias;
  /** Nouvelles cartes par jour (défaut 10). */
  nouvellesParJour?: number;
  /** Cet appareil et son horloge logique (ADR 0009). Propre à l'appareil : jamais transféré. */
  appareil?: { id: string; horloge: Horloge };
  /** Emplois du temps suivis par lien (ADR 0013). Le lien est un secret : jamais montré en entier ni lu par l'IA. */
  abonnements?: Abonnement[];
  /** Sites épinglés dans Sources (J20), proposés dans Ctrl K. */
  sites?: SiteEpingle[];
  /** Semaines types (J24), 8 au plus ; transférées avec l'archive. */
  modeles?: ModeleSemaine[];
  /** Nom et couleur des agendas (J34) : un agenda = la source d'un créneau. */
  agendas?: Agenda[];
  /** Séances d'écriture (J38) : {espace, date, mots}, jamais de texte. */
  ecritures?: SeanceEcriture[];
  /** Publications des activités qui en suivent (J41). */
  publications?: Publication[];
  /** Planches des notes (J42) : une par note, id = id de la note. */
  planches?: Planche[];
  /** Dernier modèle appliqué (alternance A/B devinée). */
  dernierModele?: { id: Id; lundi: string };
  /** Suppressions datées, transférées pour qu'un autre appareil les applique. */
  tombes?: Tombe[];
  /** Assistant IA (ADR 0008) : lu par le serveur MCP à chaque appel. Absent = désactivé. */
  ia?: ReglagesIA;
  /** Identité visuelle (ADR 0012) : transférée avec l'archive .grio. */
  identite?: Identite;
  /** Affichage de cet appareil : thème et teinte, jamais transférés. */
  affichage?: Affichage;
  /** Bloc de focus en cours (X2) : horodaté, il survit à la mise en arrière-plan et au redémarrage. */
  focus?: SessionFocus;
  /** Idées mises de côté pendant un focus, enregistrées tout de suite. */
  parking?: IdeeParquee[];
  /** Termes du lexique que l'élève ne veut plus voir soulignés (clés normalisées). */
  lexiqueMasque?: string[];
  /** « Reformule d'abord » : dernier jour où Grio l'a proposé, par cours (une fois par jour au plus). */
  reformule?: Record<Id, string>;
}

export interface SessionFocus {
  debut: IsoDateTime;
  minutes: number;
  titre: string;
  tacheId?: Id;
  espaceId?: Id;
}

export interface IdeeParquee { id: Id; texte: string; creeLe: IsoDateTime; pendant?: string }

export interface ReglagesIA {
  actif: boolean;
  /** « tous » ou les ids des cours partagés. */
  cours: "tous" | Id[];
  /** Mode examen : accès coupé jusqu'à cette date. */
  examenJusqua?: IsoDateTime;
  /** Date de lecture de l'écran d'information. */
  accepteLe?: IsoDateTime;
}

/** Journée de travail par jour de la semaine (0 = dimanche), minutes depuis minuit ; `null` = jour sans travail. */
export interface Preferences {
  journees: Array<{ debut: number; fin: number } | null>;
  pause?: { debut: number; fin: number };
}

export const PREFERENCES_PAR_DEFAUT: Preferences = {
  journees: Array.from({ length: 7 }, (_, j) => (j === 0 ? null : { debut: 8 * 60, fin: 21 * 60 })),
  pause: { debut: 12 * 60, fin: 13 * 60 + 30 },
};

export type Action =
  | { type: "ajouter_creneaux"; creneaux: Creneau[] }
  | { type: "maj_creneaux"; creneaux: Creneau[] }
  | { type: "supprimer_creneau"; id: Id }
  /** Remplace tous les créneaux d'une source importée (réimport sans doublons). */
  | { type: "importer_creneaux"; sourceId: Id; creneaux: Creneau[]; espaces: Espace[] }
  | { type: "creer_espace"; espace: Espace }
  | { type: "enregistrer_modele"; modele: ModeleSemaine }
  | { type: "supprimer_modele"; id: Id }
  | { type: "modele_applique"; id: Id; lundi: string }
  | { type: "maj_espace"; id: Id; modif: Partial<Omit<Espace, "id">> }
  | { type: "remplacer_espace"; espace: Espace }
  | { type: "supprimer_espace"; id: Id }
  | { type: "creer_tache"; tache: Tache }
  | { type: "etat_tache"; id: Id; etat: EtatTache }
  /** Modifier des champs d'une tâche (`null` retire un champ facultatif). */
  | { type: "maj_tache"; id: Id; champs: { [K in keyof Tache]?: Tache[K] | null } }
  /** Remplacer tâches et créneaux d'un coup (supprimer, laisser tomber, annuler). */
  | { type: "remplacer_taches"; taches: Tache[]; creneaux: Creneau[] }
  | { type: "preferences"; preferences: Preferences }
  | { type: "reviser_carte"; entree: EntreeJournal }
  | { type: "nouvelles_par_jour"; valeur: number }
  | { type: "creer_vue"; vue: Vue }
  | { type: "supprimer_vue"; id: Id }
  | { type: "creer_note"; note: NoteBrouillon }
  | { type: "supprimer_note"; id: Id }
  | { type: "maj_note"; id: Id; titre?: string; texte?: string }
  /** Titre automatique (J46) : posé par Grio, remplacé dès que l'élève écrit le sien. */
  | { type: "titre_auto"; id: Id; titre: string }
  | { type: "note_privee"; id: Id; privee: boolean }
  | { type: "reglages_ia"; ia: ReglagesIA }
  /** Après un import (ou pour l'annuler) : l'état entier est remplacé, sans nouvel horodatage. */
  | { type: "remplacer_etat"; etat: Etat }
  /** Modification réversible du Planning (voir `Changement` dans @grio/core). */
  | { type: "changer_creneaux"; changement: Changement }
  /** Ranger une note : `null` = la remettre « À ranger ». */
  | { type: "ranger_note"; id: Id; espaceId: Id | null }
  | { type: "reprise"; texte: string }
  | { type: "focus_demarrer"; focus: SessionFocus }
  /** Fin du bloc (ou arrêt) : le temps passé s'ajoute au temps réel de la tâche, sans reproche. */
  | { type: "focus_terminer"; maintenant: IsoDateTime }
  | { type: "parquer"; idee: IdeeParquee }
  | { type: "retirer_idee"; id: Id }
  | { type: "lexique_masque"; cle: string; masque: boolean }
  | { type: "reformule_proposee"; espaceId: Id; jour: string }
  | { type: "theme"; theme: Etat["theme"] }
  | { type: "identite"; modif: Partial<Omit<Identite, "modifieLe">>; maintenant: string }
  | { type: "affichage"; modif: Partial<Affichage> }
  | { type: "abonner"; abonnement: Abonnement; creneaux: Creneau[]; espaces: Espace[] }
  | { type: "oublier_abonnement"; id: Id }
  | { type: "regler_agenda"; agenda: Agenda }
  | { type: "ecriture_ajouter"; seance: SeanceEcriture }
  | { type: "publication_maj"; publication: Publication }
  | { type: "publication_supprimer"; id: string }
  | { type: "planche_maj"; planche: Planche }
  | { type: "retirer_agenda"; id: Id }
  | { type: "epingler_site"; site: SiteEpingle }
  | { type: "retirer_site"; id: Id }
  | { type: "reinitialiser"; etat: Etat };

/** Une matière s'affiche avec un point plein, une activité avec un anneau. */
export const estActivite = (e: Pick<Espace, "type">) => e.type !== "matiere";

/**
 * Couleur pour un nouvel espace : la moins utilisée parmi ceux du même genre
 * (cours ou activité), puis parmi tous, pour se distinguer d'un coup d'œil.
 */
export function couleurLibre(espaces: Pick<Espace, "type" | "couleur" | "archive">[], activite: boolean): CleCouleur {
  const actifs = espaces.filter((e) => !e.archive);
  const usage = (c: string, memeGenre: boolean) => actifs.filter((e) => e.couleur === c && (!memeGenre || estActivite(e) === activite)).length;
  return [...COULEURS].sort((x, y) => usage(x, true) - usage(y, true) || usage(x, false) - usage(y, false))[0] ?? "blue";
}
