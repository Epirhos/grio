/**
 * Index des notes partagé par toute l'app (ADR 0006) : une seule instance, mise à jour
 * de façon incrémentale à chaque changement des notes.
 */
import { useMemo } from "react";
import { IndexNotes, renvoisDeNotes, titreDeNote } from "@grio/core";
import { useEtat } from "./magasin";

const index = new IndexNotes();

export function useIndex(): IndexNotes {
  const { etat } = useEtat();
  // Les notes vides (en cours de création) n'ont rien à chercher.
  return useMemo(() => {
    // Renvois d'une planche (J42) : comptés comme liens de la note, donc rétroliens de la note citée.
    const titres = new Map(etat.notes.map((n) => [n.id, titreDeNote(n)]));
    const renvois = new Map((etat.planches ?? []).map((p) => [p.id, renvoisDeNotes(p).map((id) => titres.get(id)).filter(Boolean)]));
    const notes = etat.notes.filter((n) => n.titre.trim() || n.texte.trim()).map((n) => {
      const r = renvois.get(n.id);
      return r?.length ? { ...n, texte: `${n.texte}\n\n${r.map((t) => `[[${t}]]`).join(" ")}` } : n;
    });
    return index.maj(notes);
  }, [etat.notes, etat.planches]);
}
