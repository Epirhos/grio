/**
 * Catalogue des outils MCP de Grio (docs/03-architecture/connecteur-mcp.md).
 * Implémentation des outils MVP : serveur.ts (J10, ADR 0008).
 */

export type Permission = "lecture" | "ecriture_validee" | "proposition";
export type Version = "MVP" | "V2";

export interface DefinitionOutil {
  nom: string;
  description: string;
  permission: Permission;
  version: Version;
}

export const OUTILS: readonly DefinitionOutil[] = [
  { nom: "chercher_notes", description: "Recherche dans les notes, filtrable par matière et par date.", permission: "lecture", version: "MVP" },
  { nom: "lire_note", description: "Renvoie une note et ses liens.", permission: "lecture", version: "MVP" },
  { nom: "emploi_du_temps", description: "Renvoie les créneaux et le temps libre d'une période (14 jours au plus).", permission: "lecture", version: "MVP" },
  { nom: "lister_taches", description: "Tâches et sous-tâches avec état et échéance.", permission: "lecture", version: "MVP" },
  { nom: "lister_cours", description: "Cours et activités partagés avec l'assistant.", permission: "lecture", version: "MVP" },
  { nom: "revisions_du_jour", description: "Cartes dues, questions seulement.", permission: "lecture", version: "MVP" },
  { nom: "reveler_reponse", description: "Réponse d'une carte, après la tentative de l'élève.", permission: "lecture", version: "MVP" },
  { nom: "creer_tache", description: "Propose une tâche et ses sous-tâches, validée par l'élève.", permission: "ecriture_validee", version: "V2" },
  { nom: "ajouter_a_note", description: "Propose un bloc marqué « écrit par l'IA » dans une note.", permission: "ecriture_validee", version: "V2" },
  { nom: "proposer_planning", description: "Propose un planning, jamais appliqué sans l'élève.", permission: "proposition", version: "V2" },
  { nom: "creer_quiz", description: "Propose un quiz à partir de notes choisies.", permission: "ecriture_validee", version: "V2" },
  { nom: "enregistrer_revision", description: "Propose d'enregistrer le résultat d'une révision.", permission: "ecriture_validee", version: "V2" },
];
