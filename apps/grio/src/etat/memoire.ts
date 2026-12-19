/** Cartes de toutes les notes et leur état de mémoire (rejoué depuis le journal). */
import { useMemo } from "react";
import { cartesDe, etatsDepuisJournal, type CarteTiree } from "@grio/core";
import { useEtat } from "./magasin";

export interface CarteApp extends CarteTiree { espaceId?: string }

export function useMemoire() {
  const { etat } = useEtat();
  const cartes = useMemo<CarteApp[]>(
    () => [...etat.notes].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
      .flatMap((n) => cartesDe(n).map((c) => ({ ...c, ...(n.espaceId ? { espaceId: n.espaceId } : {}) }))),
    [etat.notes],
  );
  const etats = useMemo(() => etatsDepuisJournal(etat.journal ?? [], etat.alias ?? {}), [etat.journal, etat.alias]);
  return { cartes, etats, journal: etat.journal ?? [] };
}
