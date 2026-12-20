import { motsDeLaSemaine, publieesDans, type Espace, type Publication } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import { TrameEspace } from "../composants/Trame";
import { IconeEspace } from "../composants/icones";
import { useApparence } from "../composants/Apparence";
import { dateLocaleDe, dureeMinutes, joursDeLaSemaine, lundiCourant } from "../donnees/temps";
import type { Aller } from "../navigation";
import { FileText, Plus } from "lucide-react";
import { Notes } from "./Notes";
import { useState } from "react";
import { CreationEnLigne } from "../composants/CreationEnLigne";
import { ARanger } from "../composants/ARanger";


/** Avancement de l'objectif de la semaine, calculé sur les créneaux (jamais punitif). */
export function avancementHebdo(espace: Espace, creneaux: ReturnType<typeof useEtat>["etat"]["creneaux"], ecritures: readonly { espaceId: string; date: string; mots: number }[] = [], publications: readonly Publication[] = []) {
  if (!espace.objectif) return null;
  const jours = new Set(joursDeLaSemaine(lundiCourant()));
  if (espace.objectif.unite === "publications") {
    const fait = publieesDans(publications, espace.id, (d) => jours.has(dateLocaleDe(d)));
    return { fait, total: espace.objectif.valeur, libelle: `${fait} / ${espace.objectif.valeur} publiée${espace.objectif.valeur > 1 ? "s" : ""}` };
  }
  if (espace.objectif.unite === "mots") {
    const fait = motsDeLaSemaine(ecritures, espace.id, (d) => jours.has(dateLocaleDe(d)));
    // Au-delà de l'objectif, on dit le nombre, sans barre qui déborde ni félicitations bruyantes.
    return { fait, total: espace.objectif.valeur, libelle: fait >= espace.objectif.valeur ? `${fait.toLocaleString("fr-FR")} mots` : `${fait.toLocaleString("fr-FR")} / ${espace.objectif.valeur.toLocaleString("fr-FR")} mots` };
  }
  const cette = creneaux.filter((c) => c.espaceId === espace.id && jours.has(dateLocaleDe(c.debut)));
  const heures = espace.objectif.unite === "minutes";
  const fait = heures ? cette.reduce((s, c) => s + dureeMinutes(c), 0) : cette.length;
  const h = (m: number) => `${String(Math.round((m / 60) * 10) / 10).replace(".", ",")} h`;
  // Libellé lisible : « 2 / 3 fois », « 1,5 h / 4 h ».
  const libelle = heures ? `${h(fait)} / ${h(espace.objectif.valeur)}` : `${fait} / ${espace.objectif.valeur} fois`;
  return { fait, total: espace.objectif.valeur, libelle };
}

export function Classeur({ onglet, aller }: { onglet: "cours" | "activites" | "notes"; aller: Aller }) {
  const apparence = useApparence();
  const { etat } = useEtat();
  const [creation, setCreation] = useState(false);
  const liste = etat.espaces.filter((e) => !e.archive && (onglet === "activites") === estActivite(e));
  const archives = etat.espaces.filter((e) => e.archive && (onglet === "activites") === estActivite(e));

  return (
    <div className="page">
      <div className="entete">
        <h1>Classeur</h1>
        {onglet !== "notes" && <div className="droite"><button className="btn" onClick={() => setCreation(true)}><Plus className="ico" />{onglet === "activites" ? "Nouvelle activité" : "Nouveau cours"}</button></div>}
      </div>
      <div className="segments" role="group" aria-label="Intercalaires">
        <button aria-pressed={onglet === "cours"} onClick={() => aller({ nom: "classeur", onglet: "cours" })}><Pastille espace={{ type: "matiere", couleur: "blue" }} />Cours</button>
        <button aria-pressed={onglet === "activites"} onClick={() => aller({ nom: "classeur", onglet: "activites" })}><Pastille espace={{ type: "activite", couleur: "rose" }} />Activités</button>
        <button aria-pressed={onglet === "notes"} onClick={() => aller({ nom: "classeur", onglet: "notes" })}><FileText className="ico" style={{ width: 14, height: 14 }} />Notes</button>
      </div>

      {onglet === "notes" ? <Notes aller={aller} /> : <>

      <ARanger aller={aller} />

      <section className="bloc">
        {creation && <CreationEnLigne key={onglet} genre={onglet === "activites" ? "activite" : "cours"} fermer={() => setCreation(false)} className="dans-classeur" />}
        {onglet === "cours" ? (
          <div className="lignes">
            {liste.map((e) => {
              const n = etat.notes.filter((x) => x.espaceId === e.id).length;
              return (
                <button key={e.id} className="ligne avec-lisiere" onClick={() => aller({ nom: "espace", id: e.id })}>
                  <span className="lisiere" aria-hidden="true"><TrameEspace identite={apparence.identite} affichage={apparence.affichage} espace={e} cellule={2} /></span>
                  <Pastille espace={e} />{e.nom}<IconeEspace id={e.icone} /><span className="fin">{n} note{n > 1 ? "s" : ""}</span>
                </button>
              );
            })}
            {liste.length === 0 && !creation && <p className="vide">Aucun cours. « Nouveau cours » en crée un.</p>}
          </div>
        ) : (
          <>
            <span className="etiquette">Cette semaine</span>
            {liste.map((e) => {
              const a = avancementHebdo(e, etat.creneaux, etat.ecritures ?? [], etat.publications ?? []);
              return (
                <button key={e.id} className="carte avec-lisiere" style={{ display: "block", width: "100%", ...varCouleur(e.couleur) }} onClick={() => aller({ nom: "espace", id: e.id })}>
                  <span className="lisiere" aria-hidden="true"><TrameEspace identite={apparence.identite} affichage={apparence.affichage} espace={e} cellule={2} /></span>
                  <span style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 600 }}>
                    <Pastille espace={e} />{e.nom}<IconeEspace id={e.icone} />
                    {a && a.fait !== null && <span className="t3" style={{ marginLeft: "auto", fontWeight: 400, fontSize: "var(--fs-13)" }}>{a.libelle}</span>}
                  </span>
                  {a && a.fait !== null && <span className="barre" style={{ display: "block" }}><i style={{ width: `${Math.min(100, (a.fait / a.total) * 100)}%` }} /></span>}
                </button>
              );
            })}
            {liste.length === 0 && !creation && <p className="vide">Sport, écriture, comptes, job : ajoute ce qui compte pour toi en dehors des cours.</p>}
          </>
        )}
      </section>

      {archives.length > 0 && (
        <section className="bloc">
          <span className="etiquette">Archivés · masqués, rien n'est perdu</span>
          <div className="lignes">
            {archives.map((e) => (
              <button key={e.id} className="ligne" style={{ color: "var(--text-2)" }} onClick={() => aller({ nom: "espace", id: e.id })}>
                <Pastille espace={e} />{e.nom}<span className="fin">Ouvrir</span>
              </button>
            ))}
          </div>
        </section>
      )}
      </>}
    </div>
  );
}
