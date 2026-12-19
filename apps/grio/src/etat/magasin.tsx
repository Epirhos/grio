/**
 * État de l'app (jalon J1) : un réducteur React, sauvegardé localement.
 * Au jalon J2, la sauvegarde passe au coffre local (Markdown + JSON) via des
 * commandes Tauri étroites ; l'interface du magasin ne change pas.
 */
import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from "react";
import { etatDeDemo } from "../donnees/demo";
import type { Action, Etat } from "./types";

const CLE = "grio.etat.v1";

function reduire(etat: Etat, action: Action): Etat {
  switch (action.type) {
    case "ajouter_creneaux":
      return { ...etat, creneaux: [...etat.creneaux, ...action.creneaux] };
    case "maj_creneaux": {
      const parId = new Map(action.creneaux.map((c) => [c.id, c]));
      return { ...etat, creneaux: etat.creneaux.map((c) => parId.get(c.id) ?? c) };
    }
    case "supprimer_creneau":
      return { ...etat, creneaux: etat.creneaux.filter((c) => c.id !== action.id) };
    case "creer_tache":
      return { ...etat, taches: [action.tache, ...etat.taches] };
    case "etat_tache":
      return { ...etat, taches: etat.taches.map((t) => (t.id === action.id ? { ...t, etat: action.etat } : t)) };
    case "creer_vue":
      return { ...etat, vues: [...etat.vues, action.vue] };
    case "supprimer_vue":
      return { ...etat, vues: etat.vues.filter((v) => v.id !== action.id) };
    case "creer_note":
      return { ...etat, notes: [action.note, ...etat.notes] };
    case "maj_note":
      return {
        ...etat,
        notes: etat.notes.map((n) =>
          n.id === action.id
            ? { ...n, titre: action.titre ?? n.titre, texte: action.texte ?? n.texte, modifieLe: new Date().toISOString() }
            : n,
        ),
      };
    case "reprise":
      return { ...etat, reprise: action.texte };
    case "theme":
      return { ...etat, theme: action.theme };
    case "reinitialiser":
      return action.etat;
  }
}

function charger(): Etat {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) {
      const e = JSON.parse(brut) as Etat;
      if (e.version === 1) return { ...e, taches: e.taches ?? [] };
    }
  } catch {
    /* stockage illisible : on repart des données de démonstration */
  }
  return etatDeDemo();
}

const Contexte = createContext<{ etat: Etat; envoyer: Dispatch<Action> } | null>(null);

export function FournisseurEtat({ children }: { children: ReactNode }) {
  const [etat, envoyer] = useReducer(reduire, undefined, charger);
  useEffect(() => {
    try {
      localStorage.setItem(CLE, JSON.stringify(etat));
    } catch {
      /* stockage plein ou indisponible : l'app reste utilisable */
    }
    document.documentElement.dataset.theme = etat.theme;
  }, [etat]);
  return <Contexte.Provider value={{ etat, envoyer }}>{children}</Contexte.Provider>;
}

export function useEtat() {
  const c = useContext(Contexte);
  if (!c) throw new Error("useEtat hors de FournisseurEtat");
  return c;
}

export const nouvelId = () => crypto.randomUUID();
