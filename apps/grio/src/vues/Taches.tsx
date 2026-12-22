/** Toutes les tâches principales, groupées par échéance. Vocabulaire neutre : « Échéance passée ». */
import { useState } from "react";
import { groupeDe, type GroupeTache } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { Pastille } from "../composants/communs";
import { TacheLigne } from "../composants/TacheLigne";
import { ajouterJours } from "@grio/core";
import { dateLocale, isoLocal } from "../donnees/temps";

const GROUPES: Array<{ cle: GroupeTache; libelle: string }> = [
  { cle: "passee", libelle: "Échéance passée" },
  { cle: "semaine", libelle: "Cette semaine" },
  { cle: "plus_tard", libelle: "Plus tard" },
  { cle: "sans_echeance", libelle: "Sans échéance" },
];

export function Taches({ ajouter }: { ajouter: () => void }) {
  const { etat } = useEtat();
  const [filtre, setFiltre] = useState<string | null>(null);
  const maintenant = new Date().toISOString();
  const fin7j = isoLocal(ajouterJours(dateLocale(), 7), "23:59");
  const principales = etat.taches
    .filter((t) => !t.parentId && t.etat !== "abandonne" && (filtre === null || t.espaceId === filtre))
    .sort((a, b) => (a.echeance ?? "9999").localeCompare(b.echeance ?? "9999"));
  const par = (g: GroupeTache) => principales.filter((t) => groupeDe(t, maintenant, fin7j) === g);
  const utilises = etat.espaces.filter((e) => etat.taches.some((t) => !t.parentId && t.espaceId === e.id && t.etat !== "abandonne"));
  const faites = par("faite");

  return (
    <div className="page">
      <div className="entete">
        <h1>Tâches</h1>
        <div className="droite"><button className="btn" onClick={ajouter}>+ Tâche<span className="kbd">Ctrl Maj N</span></button></div>
      </div>
      {utilises.length > 1 && (
        <div className="puces" role="group" aria-label="Filtrer par cours">
          <button className="puce" aria-pressed={filtre === null} onClick={() => setFiltre(null)}>Toutes</button>
          {utilises.map((e) => <button key={e.id} className="puce" aria-pressed={filtre === e.id} onClick={() => setFiltre(filtre === e.id ? null : e.id)}><Pastille espace={e} />{e.nom}</button>)}
        </div>
      )}
      <p className="t3 aide-taches">Clic droit (ou appui long) sur une tâche : ouvrir, marquer faite, placer, supprimer.</p>
      {!principales.length && <p className="vide">Aucune tâche. « Tâche ou créneau » (Ctrl Maj N) : « CER prosit 3 pour jeudi 18h ».</p>}
      {GROUPES.map(({ cle, libelle }) => {
        const liste = par(cle);
        if (!liste.length) return null;
        return (
          <section key={cle} className="bloc">
            <span className="etiquette">{libelle} · {liste.length}</span>
            <div className="lignes">{liste.map((t) => <TacheLigne key={t.id} tache={t} />)}</div>
          </section>
        );
      })}
      {faites.length > 0 && (
        <details className="bloc faites" open={faites.length <= 8}>
          <summary className="etiquette">Faites · {faites.length} · bravo</summary>
          <div className="lignes">{faites.map((t) => <TacheLigne key={t.id} tache={t} />)}</div>
        </details>
      )}
    </div>
  );
}
