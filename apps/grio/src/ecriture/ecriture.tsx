/**
 * Mots écrits pendant un focus (A4, J38, ADR 0035). Seulement pour un espace avec un objectif en mots,
 * seulement pendant un focus. Instantané gardé sur l'appareil (une séance interrompue se retrouve) ;
 * le texte collé ne compte pas ; on n'enregistre que {espace, date, mots}, jamais de texte.
 */
import { useEffect, useState } from "react";
import { compterMots, instantane, motsAjoutes, type Instantane } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import type { Etat } from "../etat/types";

const CLE = "grio.motsFocus";
const CLE_COMPTEUR = "grio.compteurMots";
interface Suivi { debut: string; espaceId: string; avant: Instantane; colles: number }

const lire = (): Suivi | null => { try { return JSON.parse(localStorage.getItem(CLE) ?? "null") as Suivi | null; } catch { return null; } };
const ecrire = (s: Suivi | null) => { if (s) localStorage.setItem(CLE, JSON.stringify(s)); else localStorage.removeItem(CLE); };

/** Espace « en mots » visé par le focus en cours, s'il y en a un. */
export function espaceDuFocus(etat: Etat): string | undefined {
  const f = etat.focus;
  if (!f) return undefined;
  const id = f.espaceId ?? etat.taches.find((t) => t.id === f.tacheId)?.espaceId;
  return etat.espaces.find((e) => e.id === id && e.objectif?.unite === "mots")?.id;
}

const notesDe = (etat: Etat, espaceId: string) => etat.notes.filter((n) => n.espaceId === espaceId);

/** Mots ajoutés depuis le début du focus (collages retirés), ou null si rien n'est suivi. */
export function motsDuFocus(etat: Etat): { espaceId: string; mots: number } | null {
  const s = lire();
  if (!s || !etat.focus || s.debut !== etat.focus.debut) return null;
  return { espaceId: s.espaceId, mots: Math.max(0, motsAjoutes(s.avant, instantane(notesDe(etat, s.espaceId))) - s.colles) };
}

/** Le texte collé dans une note ne compte pas comme écrit (copier n'est pas écrire). */
export function signalerCollage(noteId: string, texte: string) {
  const s = lire();
  if (s) window.dispatchEvent(new CustomEvent("grio:colle", { detail: { noteId, mots: compterMots(texte) } }));
}

/** Démarre le suivi au début d'un focus, l'enregistre à sa fin. */
export function useSuiviEcriture() {
  const { etat, envoyer } = useEtat();
  const f = etat.focus;
  const espaceId = espaceDuFocus(etat);
  useEffect(() => {
    const s = lire();
    if (f && espaceId && s?.debut !== f.debut) ecrire({ debut: f.debut, espaceId, avant: instantane(notesDe(etat, espaceId)), colles: 0 });
    if (!f && s) {
      // Fin du focus : la séance est enregistrée (zéro compris : une relecture est une vraie séance).
      const mots = Math.max(0, motsAjoutes(s.avant, instantane(notesDe(etat, s.espaceId))) - s.colles);
      envoyer({ type: "ecriture_ajouter", seance: { id: nouvelId(), espaceId: s.espaceId, date: new Date().toISOString(), mots } });
      ecrire(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f?.debut, espaceId]);
  useEffect(() => {
    const colle = (e: Event) => {
      const { noteId, mots } = (e as CustomEvent<{ noteId: string; mots: number }>).detail;
      const s = lire();
      if (s && etat.notes.find((n) => n.id === noteId)?.espaceId === s.espaceId) ecrire({ ...s, colles: s.colles + mots });
    };
    window.addEventListener("grio:colle", colle);
    return () => window.removeEventListener("grio:colle", colle);
  }, [etat.notes]);
}

export const compteurActif = () => localStorage.getItem(CLE_COMPTEUR) !== "non";

/** Compteur discret sous le titre d'une note d'un espace « en mots ». */
export function CompteurMots({ texte }: { texte: string }) {
  const [actif] = useState(compteurActif);
  if (!actif) return null;
  const n = compterMots(texte);
  return <span className="compteur-mots t3" aria-live="off">{n.toLocaleString("fr-FR")} mot{n > 1 ? "s" : ""}</span>;
}

export function ReglagesEcriture() {
  const [oui, setOui] = useState(compteurActif);
  return (
    <label className="interrupteur large">
      <input type="checkbox" checked={oui} onChange={(e) => { setOui(e.target.checked); localStorage.setItem(CLE_COMPTEUR, e.target.checked ? "oui" : "non"); }} />
      Afficher le nombre de mots dans les notes d'un objectif en mots
    </label>
  );
}
