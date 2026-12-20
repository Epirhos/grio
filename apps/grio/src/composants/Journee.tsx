/**
 * « Ma journée » (J47, ADR 0044) : la suite du jour en tuiles lisibles d'un coup d'œil
 * (grande heure, trait à la couleur du cours, cours en petit, titre), une tuile se déplie
 * (fin, durée, tâche liée, Focus) ; puis demain et après-demain en une ligne chacun.
 */
import { useState } from "react";
import { ChevronDown, Timer } from "lucide-react";
import type { Creneau } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { varCouleur } from "./communs";
import { dateLocale, dateLocaleDe, heureCourte, jourLong } from "../donnees/temps";
import { echeanceLisible } from "./TacheLigne";
import { focusPour } from "./Focus";
import type { Aller } from "../navigation";

const duree = (c: Creneau) => { const m = Math.round((Date.parse(c.fin) - Date.parse(c.debut)) / 60000); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}` : `${m} min`; };

export function Journee({ creneaux, titre, aller }: { creneaux: Creneau[]; titre: string; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const espace = (id?: string) => etat.espaces.find((e) => e.id === id);
  const jours = [1, 2].map((d) => {
    const j = new Date(); j.setDate(j.getDate() + d);
    const cle = dateLocale(j);
    const liste = etat.creneaux.filter((c) => dateLocaleDe(c.debut) === cle).sort((a, b) => a.debut.localeCompare(b.debut));
    return { cle, nom: d === 1 ? "Demain" : jourLong(cle).split(" ")[0]!, liste };
  }).filter((j) => j.liste.length);
  if (!creneaux.length && !jours.length) return null;
  return (
    <section className="bloc journee" aria-label={titre}>
      <div className="entete-journee"><span className="etiquette">{titre}</span><span className="t3">{jourLong(dateLocale())}</span></div>
      <div className="tuiles-journee">
        {creneaux.map((c) => {
          const e = espace(c.espaceId);
          const tache = c.tacheId ? etat.taches.find((t) => t.id === c.tacheId) : undefined;
          const deplie = ouvert === c.id;
          return (
            <div key={c.id} className={`tuile-creneau${deplie ? " depliee" : ""}`} style={varCouleur(e?.couleur)}>
              <button className="tete-tuile" aria-expanded={deplie} onClick={() => setOuvert(deplie ? null : c.id)}>
                <span className="heure-tuile">{heureCourte(c.debut)}</span>
                <i className="trait-tuile" aria-hidden="true" />
                <span className="quoi-tuile"><span className="cours-tuile">{e?.nom ?? "Créneau"}</span><b>{c.titre}</b></span>
                <ChevronDown className="ico chevron-tuile" />
              </button>
              {deplie && (
                <div className="corps-tuile">
                  <span className="t2">Jusqu'à {heureCourte(c.fin)} · {duree(c)}</span>
                  {tache && <span className="t3">{tache.titre} · {echeanceLisible(tache)}</span>}
                  <button className="btn" onClick={() => envoyer({ type: "focus_demarrer", focus: focusPour(c.titre, { ...(tache ? { tacheId: tache.id } : {}), ...(c.espaceId ? { espaceId: c.espaceId } : {}) }) })}><Timer className="ico" />Focus</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {jours.length > 0 && (
        <div className="jours-suivants">
          {jours.map((j) => (
            <button key={j.cle} className="jour-suivant" onClick={() => aller({ nom: "planning" })}>
              <span className="pastilles-jour" aria-hidden="true">{j.liste.slice(0, 4).map((c) => <i key={c.id} style={varCouleur(espace(c.espaceId)?.couleur)} />)}</span>
              <span className="nom-jour"><b>{j.nom}</b><span className="t3">{heureCourte(j.liste[0]!.debut)} – {heureCourte(j.liste[j.liste.length - 1]!.fin)} · {j.liste.length} créneau{j.liste.length > 1 ? "x" : ""}</span></span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
