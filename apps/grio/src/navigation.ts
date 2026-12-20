import type { Id } from "@grio/core";

export type Route =
  | { nom: "aujourdhui" }
  | { nom: "classeur"; onglet: "cours" | "activites" | "notes" }
  | { nom: "planning" }
  | { nom: "reviser" }
  | { nom: "taches" }
  | { nom: "espace"; id: Id }
  | { nom: "note"; id: Id };

export type Aller = (r: Route) => void;

/** « Placer pour moi » demandé depuis un autre écran (revue de la semaine) : lancé à l'ouverture du Planning. */
export const demandePlacement: { id: string | null } = { id: null };
