/** Index du lexique partagé par toute l'app (J12) : mis à jour de façon incrémentale. */
import { useMemo } from "react";
import { IndexLexique } from "@grio/core";
import { useEtat } from "./magasin";

const index = new IndexLexique();

export function useLexique(): IndexLexique {
  const { etat } = useEtat();
  return useMemo(() => index.maj(etat.notes), [etat.notes]);
}
