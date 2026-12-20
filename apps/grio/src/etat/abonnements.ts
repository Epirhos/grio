/**
 * Abonnements iCal côté app (J15, ADR 0013) : récupération par la commande native,
 * actualisation au lancement puis toutes les 6 h, état propre à l'appareil.
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { comparer, creneauxDepuis, decision, devinerEspace, doitActualiser, lireIcs, resumeChangements, type Abonnement, type CalendrierIcs, type Creneau, type EtatAbonnement, type Id } from "@grio/core";
import { dansApp } from "./stockage";
import { useEtat } from "./magasin";
import { estActivite, type Etat } from "./types";
import { decalageLocal } from "../donnees/temps";
import { annoncer } from "../composants/Annonce";

const CLE = "grio.abonnements.etat";
/** Une seule récupération à la fois par abonnement, quel que soit l'écran qui la demande. */
const enCours = new Set<Id>();

export class ErreurAbonnement extends Error {}

/** Récupère et lit un calendrier ; le lien ne figure jamais dans le message d'erreur. */
export async function recupererCalendrier(url: string): Promise<CalendrierIcs> {
  if (!dansApp()) throw new ErreurAbonnement("L'abonnement par lien fonctionne dans l'application Grio (pas dans un navigateur).");
  let texte: string;
  try { texte = await invoke<string>("recuperer_ics", { url }); }
  catch (e) { throw new ErreurAbonnement(typeof e === "string" ? e : "Connexion impossible."); }
  return lireIcs(texte, { decalage: decalageLocal });
}

// --- État par appareil (petit magasin externe, partagé entre composants) ---
let etats: Record<Id, EtatAbonnement> = (() => { try { return JSON.parse(localStorage.getItem(CLE) ?? "{}") as Record<Id, EtatAbonnement>; } catch { return {}; } })();
const abonnes = new Set<() => void>();
function poser(id: Id, e: EtatAbonnement | undefined) {
  etats = { ...etats };
  if (e) etats[id] = e; else delete etats[id];
  localStorage.setItem(CLE, JSON.stringify(etats));
  abonnes.forEach((f) => f());
}
export const useEtatsAbonnements = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => etats);

/** Actualisations en attente de l'accord de l'élève (grosse disparition). */
export interface EnAttente { abonnement: Abonnement; creneaux: Creneau[]; retires: number; total: number }
let attente: Record<Id, EnAttente> = {};
const abonnesAttente = new Set<() => void>();
const poserAttente = (id: Id, a: EnAttente | undefined) => { attente = { ...attente }; if (a) attente[id] = a; else delete attente[id]; abonnesAttente.forEach((f) => f()); };
export const useAttente = () => useSyncExternalStore((f) => { abonnesAttente.add(f); return () => abonnesAttente.delete(f); }, () => attente);
/** Juste après l'abonnement : inutile de relire le calendrier aussitôt. */
export const marquerReussi = (id: Id) => poser(id, { reussiLe: new Date().toISOString() });
export const oublierEtat = (id: Id) => { poser(id, undefined); poserAttente(id, undefined); };

export const typePour = (etat: Etat) => (espaceId: Id | undefined): Creneau["type"] => {
  const e = etat.espaces.find((x) => x.id === espaceId);
  return e && estActivite(e) ? "activite" : "cours";
};

/** Actualise les abonnements : au lancement, toutes les 6 h, ou à la demande. */
export function useActualisation(auto = false) {
  const { etat, envoyer } = useEtat();
  const courant = useRef(etat);
  courant.current = etat;

  const actualiser = useCallback(async (id: Id, manuel = false) => {
    if (enCours.has(id)) return;
    const ab = courant.current.abonnements?.find((a) => a.id === id);
    if (!ab) return;
    enCours.add(id);
    try {
      const cal = await recupererCalendrier(ab.url);
      const e = courant.current;
      const anciens = e.creneaux.filter((c) => c.sourceId === ab.id);
      const nouveaux = creneauxDepuis(cal, ab.id, ab.correspondances, typePour(e), (t) => devinerEspace(t, e.espaces));
      const d = decision(anciens, nouveaux);
      const maintenant = new Date().toISOString();
      if (d === "vide") {
        poser(id, { ...etats[id], echecDepuis: etats[id]?.echecDepuis ?? maintenant, message: "Calendrier reçu vide" });
        if (manuel) annoncer("Calendrier reçu vide : ancienne version gardée.");
        return;
      }
      if (d === "confirmer") {
        poserAttente(id, { abonnement: ab, creneaux: nouveaux, retires: comparer(anciens, nouveaux).retires, total: anciens.length });
        poser(id, { reussiLe: maintenant });
        return;
      }
      const resume = resumeChangements(comparer(anciens, nouveaux));
      if (resume) envoyer({ type: "importer_creneaux", sourceId: ab.id, creneaux: nouveaux, espaces: [] });
      poser(id, { reussiLe: maintenant });
      if (resume || manuel) annoncer(`${ab.nom} : ${resume || "rien n'a changé"}.`);
    } catch (err) {
      const message = err instanceof ErreurAbonnement ? err.message : "Actualisation impossible.";
      poser(id, { ...etats[id], echecDepuis: etats[id]?.echecDepuis ?? new Date().toISOString(), message });
      if (manuel) annoncer(`${ab.nom} : ${message}`);
    } finally {
      enCours.delete(id);
    }
  }, [envoyer]);

  // Au lancement, puis vérification toutes les 15 min (actualise ce qui a plus de 6 h).
  const ids = (etat.abonnements ?? []).map((a) => a.id).join(",");
  useEffect(() => {
    if (!auto || !dansApp() || !ids) return;
    const tour = () => { for (const a of courant.current.abonnements ?? []) if (doitActualiser(etats[a.id], Date.now())) void actualiser(a.id); };
    tour();
    const t = setInterval(tour, 15 * 60_000);
    return () => clearInterval(t);
  }, [auto, ids, actualiser]);

  const appliquerAttente = useCallback((id: Id) => {
    const a = attente[id];
    if (!a) return;
    envoyer({ type: "importer_creneaux", sourceId: id, creneaux: a.creneaux, espaces: [] });
    poserAttente(id, undefined);
    annoncer(`${a.abonnement.nom} : emploi du temps mis à jour.`);
  }, [envoyer]);

  return { actualiser, appliquerAttente, garderAncien: (id: Id) => poserAttente(id, undefined) };
}
