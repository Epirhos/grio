import type { CSSProperties } from "react";
import { ajouterJours, lundiDe, type Creneau, type Espace } from "@grio/core";
import { varCouleur } from "../composants/communs";
import { estActivite } from "../etat/types";
import { dateLocale, dateLocaleDe, heureCourte, numeroDuJour } from "../donnees/temps";

const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
/** « décembre 2026 » pour « 2026-12 ». */
export const nomDuMois = (mois: string) => fmtMois.format(new Date(`${mois}-15T12:00:00`));
/** Mois voisin : « 2026-12 » + 1 → « 2027-01 ». */
export const moisDecale = (mois: string, n: number) => {
  const d = new Date(`${mois}-15T12:00:00`);
  d.setMonth(d.getMonth() + n);
  return dateLocale(d).slice(0, 7);
};
/** Le mois d'une semaine est celui de son jeudi (comme les numéros de semaine). */
export const moisDeSemaine = (lundi: string) => ajouterJours(lundi, 3).slice(0, 7);
/** Les jours affichés : semaines entières, du lundi qui ouvre le mois au dimanche qui le clôt. */
export function joursDuMois(mois: string): string[] {
  const debut = lundiDe(`${mois}-01`);
  const jours: string[] = [];
  for (let j = debut; j.slice(0, 7) <= mois || jours.length % 7; j = ajouterJours(j, 1)) jours.push(j);
  return jours;
}

/** Vue Mois (J51) : une vue d'ensemble, lecture seule ; toucher un jour ouvre sa semaine. */
export function GrilleMois({ mois, creneaux, espaces, ouvrirJour }: {
  mois: string; creneaux: Creneau[]; espaces: Espace[]; ouvrirJour: (jour: string) => void;
}) {
  const jours = joursDuMois(mois);
  const aujourdhui = dateLocale();
  const parJour = new Map<string, Creneau[]>();
  for (const c of creneaux) {
    const j = dateLocaleDe(c.debut);
    parJour.set(j, [...(parJour.get(j) ?? []), c]);
  }
  return (
    <div className="mois" role="grid" aria-label={`Mois de ${nomDuMois(mois)}`}>
      {JOURS.map((j) => <span key={j} className="entete-jour" role="columnheader">{j}</span>)}
      {jours.map((j) => {
        const liste = (parJour.get(j) ?? []).sort((a, b) => a.debut.localeCompare(b.debut));
        const hors = j.slice(0, 7) !== mois;
        const n = liste.length;
        return (
          <button key={j} role="gridcell" className={`case-jour${hors ? " hors" : ""}${j === aujourdhui ? " aujourdhui" : ""}`}
            aria-current={j === aujourdhui ? "date" : undefined} onClick={() => ouvrirJour(j)}
            aria-label={`${j.slice(8)} ${nomDuMois(j.slice(0, 7))} : ${n ? `${n} créneau${n > 1 ? "x" : ""}` : "libre"} · ouvrir la semaine`}>
            <b>{numeroDuJour(j)}</b>
            {liste.slice(0, 3).map((c) => {
              const e = espaces.find((x) => x.id === c.espaceId);
              return (
                <span key={c.id} className={`puce-creneau${e && estActivite(e) ? " activite" : ""}`} style={varCouleur(e?.couleur) as CSSProperties} title={`${heureCourte(c.debut)} – ${heureCourte(c.fin)} · ${c.titre}`}>
                  <i>{heureCourte(c.debut)}</i>{c.titre}
                </span>
              );
            })}
            {n > 3 && <span className="autres">+{n - 3} autre{n - 3 > 1 ? "s" : ""}</span>}
          </button>
        );
      })}
    </div>
  );
}
