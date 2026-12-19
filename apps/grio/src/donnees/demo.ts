/**
 * Données de démonstration, calées sur la semaine en cours. Chargées seulement
 * sur demande (« Voir une démonstration ») : le premier lancement est vide.
 */
import { ajouterJours, type Creneau, type Espace, type TypeCreneau } from "@grio/core";
import type { Etat } from "../etat/types";
import { isoLocal, lundiCourant } from "./temps";

const ESPACES: Espace[] = [
  { id: "cyber", nom: "Cybersécurité", type: "matiere", couleur: "blue" },
  { id: "gl", nom: "Génie logiciel", type: "matiere", couleur: "violet" },
  { id: "maths", nom: "Mathématiques", type: "matiere", couleur: "amber" },
  { id: "anglais", nom: "Anglais", type: "matiere", couleur: "teal" },
  { id: "reseaux", nom: "Réseaux · 3 comptes", type: "reseau_social", couleur: "rose", objectif: { unite: "publications", valeur: 3 } },
  { id: "basket", nom: "Basket", type: "sport", couleur: "amber", objectif: { unite: "seances", valeur: 3 } },
  { id: "ecriture", nom: "Écriture · roman", type: "ecriture", couleur: "teal", objectif: { unite: "minutes", valeur: 240 } },
  { id: "travail", nom: "Travail (alternance)", type: "projet", couleur: "green" },
];

/** [jour 0-6, début, fin, titre, espace] */
const SEMAINE: Array<[number, string, string, string, string]> = [
  [0, "08:30", "10:30", "Prosit aller", "cyber"],
  [0, "13:30", "17:30", "Travail", "travail"],
  [0, "18:30", "19:30", "Reel · tournage", "reseaux"],
  [1, "09:00", "11:30", "Workshop UML", "gl"],
  [1, "14:00", "15:30", "CER · rédaction", "cyber"],
  [1, "19:00", "20:30", "Basket", "basket"],
  [2, "09:00", "12:00", "Théorie des jeux", "maths"],
  [2, "19:30", "21:00", "Écriture", "ecriture"],
  [3, "08:00", "11:00", "Projet HumanForYou", "gl"],
  [3, "17:00", "18:00", "Anglais", "anglais"],
  [3, "19:00", "20:30", "Basket", "basket"],
  [4, "10:00", "12:00", "Prosit retour", "cyber"],
  [4, "14:00", "18:00", "Travail", "travail"],
  [5, "10:00", "12:00", "Match", "basket"],
];

export function etatDeDemo(): Etat {
  const lundi = lundiCourant();
  const creneaux: Creneau[] = SEMAINE.map(([j, d, f, titre, espaceId], i) => {
    const date = ajouterJours(lundi, j);
    const espace = ESPACES.find((e) => e.id === espaceId);
    const type: TypeCreneau = espace?.type === "matiere" ? "cours" : "activite";
    return { id: `demo-${i}`, debut: isoLocal(date, d), fin: isoLocal(date, f), type, titre, sourceId: "manuel", espaceId };
  });
  return {
    version: 1,
    demo: true,
    espaces: ESPACES,
    creneaux,
    taches: [
      { id: "t1", titre: "Rendre le CER Prosit 3", espaceId: "cyber", echeance: isoLocal(ajouterJours(lundi, 10), "18:00"), dureeEstimee: 150, etat: "a_faire", dependances: [], notionIds: [], assignees: [] },
      { id: "t2", titre: "Monter le Reel « coulisses »", espaceId: "reseaux", echeance: isoLocal(ajouterJours(lundi, 11), "12:00"), dureeEstimee: 60, etat: "a_faire", dependances: [], notionIds: [], assignees: [] },
    ],
    vues: [],
    notes: [
      { id: "n1", titre: "Chiffrement asymétrique", espaceId: "cyber", texte: "## Principe\n\nRSA chiffre avec la **clé publique** du destinataire.\n\n? Pourquoi Diffie-Hellman seul est-il vulnérable ?", modifieLe: new Date().toISOString() },
      { id: "n2", titre: "Chapitre 4 · la lettre", espaceId: "ecriture", texte: "Léa découvre la lettre.\n\n- Prochaine scène : la gare\n- Garder le ton du chapitre 2", modifieLe: new Date().toISOString() },
    ],
    vacances: [ajouterJours(lundi, 28), ajouterJours(lundi, 35)],
    reprise: "",
    theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  };
}

/** Premier lancement : rien de pré-rempli, l'élève crée ses cours et activités. */
export function etatVide(): Etat {
  return {
    version: 1, espaces: [], creneaux: [], taches: [], vues: [], notes: [], vacances: [], reprise: "",
    theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  };
}
