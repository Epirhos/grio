/**
 * Sources (J20) : état du panneau, partagé par la note, le lanceur et les réglages.
 * Ordinateur seulement ; ailleurs, `sourcesDisponible()` est faux et rien n'apparaît.
 */
import { useSyncExternalStore } from "react";
import { MOTEURS, type Moteur } from "@grio/core";
import { dansApp } from "../etat/stockage";

/** `url` : page affichée (rapportée par la vue) ; `demande` : dernière page demandée par l'élève. */
export interface EtatSources { ouvert: boolean; url: string; titre: string; chargement: boolean; demande: { url: string; n: number } }
let etat: EtatSources = { ouvert: false, url: "", titre: "", chargement: false, demande: { url: "", n: 0 } };
const abonnes = new Set<() => void>();

export const sourcesDisponible = () => dansApp() && !/android|iphone|ipad/i.test(navigator.userAgent);
export const lireSources = () => etat;
export function majSources(m: Partial<EtatSources>) {
  etat = { ...etat, ...m };
  document.body.classList.toggle("sources-ouvert", etat.ouvert);
  abonnes.forEach((f) => f());
}
export const useSources = () => useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, lireSources);

/** Ouvre Sources : avec une adresse, la page ; sans, l'accueil (sources de la note, sites épinglés). */
export function ouvrirSources(url = "") {
  if (!url && etat.ouvert) return;
  majSources({ ouvert: true, url, titre: "", chargement: !!url, demande: { url, n: etat.demande.n + 1 } });
}

const CLE_MOTEUR = "grio.moteur";
export function moteurChoisi(): Moteur | null {
  const m = localStorage.getItem(CLE_MOTEUR);
  return m && m in MOTEURS ? (m as Moteur) : null;
}
export const choisirMoteur = (m: Moteur) => localStorage.setItem(CLE_MOTEUR, m);

const CLE_FORMAT = "grio.citation.format";
export const formatCitation = (): "simple" | "apa" => (localStorage.getItem(CLE_FORMAT) === "apa" ? "apa" : "simple");
export const choisirFormat = (f: "simple" | "apa") => localStorage.setItem(CLE_FORMAT, f);
