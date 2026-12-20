/** Cartes de toutes les notes et leur état de mémoire (rejoué depuis le journal). */
import { useMemo } from "react";
import { cartesDe, etatsDepuisJournal, type CarteTiree } from "@grio/core";
import { useEtat } from "./magasin";

export interface CarteApp extends CarteTiree { espaceId?: string }

/**
 * Cache par objet note (J46) : une note non modifiée garde le même objet dans l'état,
 * donc ses cartes ne sont pas recalculées à chaque frappe dans une autre note.
 */
const cache = new WeakMap<object, CarteTiree[]>();
export function cartesDeNote(n: Parameters<typeof cartesDe>[0]): CarteTiree[] {
  let c = cache.get(n);
  if (!c) { c = cartesDe(n); cache.set(n, c); }
  return c;
}

export function useMemoire() {
  const { etat } = useEtat();
  const cartes = useMemo<CarteApp[]>(
    () => [...etat.notes].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
      .flatMap((n) => cartesDeNote(n).map((c) => ({ ...c, ...(n.espaceId ? { espaceId: n.espaceId } : {}) }))),
    [etat.notes],
  );
  const etats = useMemo(() => etatsDepuisJournal(etat.journal ?? [], etat.alias ?? {}), [etat.journal, etat.alias]);
  return { cartes, etats, journal: etat.journal ?? [] };
}
