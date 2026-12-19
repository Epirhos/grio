/**
 * Index des notes partagé par toute l'app (ADR 0006) : une seule instance, mise à jour
 * de façon incrémentale à chaque changement des notes.
 */
import { useMemo } from "react";
import { IndexNotes } from "@grio/core";
import { useEtat } from "./magasin";

const index = new IndexNotes();

export function useIndex(): IndexNotes {
  const { etat } = useEtat();
  // Les notes vides (en cours de création) n'ont rien à chercher.
  return useMemo(() => index.maj(etat.notes.filter((n) => n.titre.trim() || n.texte.trim())), [etat.notes]);
}
