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
