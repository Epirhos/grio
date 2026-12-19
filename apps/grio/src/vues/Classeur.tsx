import type { Espace } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import { dateLocaleDe, dureeMinutes, joursDeLaSemaine, lundiCourant } from "../donnees/temps";
import type { Aller } from "../navigation";
import { Plus } from "lucide-react";

const UNITES = { minutes: "min", seances: "séances", mots: "mots", publications: "publications" } as const;

/** Avancement de l'objectif de la semaine, calculé sur les créneaux (jamais punitif). */
export function avancementHebdo(espace: Espace, creneaux: ReturnType<typeof useEtat>["etat"]["creneaux"]) {
  if (!espace.objectif) return null;
  const jours = new Set(joursDeLaSemaine(lundiCourant()));
  const cette = creneaux.filter((c) => c.espaceId === espace.id && jours.has(dateLocaleDe(c.debut)));
  const fait = espace.objectif.unite === "minutes" ? cette.reduce((s, c) => s + dureeMinutes(c), 0) : espace.objectif.unite === "seances" ? cette.length : null;
  return { fait, total: espace.objectif.valeur, unite: UNITES[espace.objectif.unite] };
}

export function Classeur({ onglet, aller, nouvelEspace }: { onglet: "cours" | "activites"; aller: Aller; nouvelEspace: (genre: "cours" | "activite") => void }) {
  const { etat } = useEtat();
  const liste = etat.espaces.filter((e) => !e.archive && (onglet === "activites") === estActivite(e));
  const archives = etat.espaces.filter((e) => e.archive && (onglet === "activites") === estActivite(e));

  return (
    <div className="page">
      <div className="entete">
        <h1>Classeur</h1>
        <div className="droite"><button className="btn" onClick={() => nouvelEspace(onglet === "activites" ? "activite" : "cours")}><Plus className="ico" />{onglet === "activites" ? "Nouvelle activité" : "Nouveau cours"}</button></div>
      </div>
      <div className="segments" role="group" aria-label="Intercalaires">
        <button aria-pressed={onglet === "cours"} onClick={() => aller({ nom: "classeur", onglet: "cours" })}><Pastille espace={{ type: "matiere", couleur: "blue" }} />Cours</button>
        <button aria-pressed={onglet === "activites"} onClick={() => aller({ nom: "classeur", onglet: "activites" })}><Pastille espace={{ type: "sport", couleur: "rose" }} />Activités</button>
      </div>

      <section className="bloc">
        {onglet === "cours" ? (
          <div className="lignes">
            {liste.map((e) => {
              const n = etat.notes.filter((x) => x.espaceId === e.id).length;
              return (
                <button key={e.id} className="ligne" onClick={() => aller({ nom: "espace", id: e.id })}>
                  <Pastille espace={e} />{e.nom}<span className="fin">{n} note{n > 1 ? "s" : ""}</span>
                </button>
              );
            })}
            {liste.length === 0 && <p className="vide">Aucun cours. « Nouveau cours » en crée un.</p>}
          </div>
        ) : (
          <>
            <span className="etiquette">Cette semaine</span>
            {liste.map((e) => {
              const a = avancementHebdo(e, etat.creneaux);
              return (
                <button key={e.id} className="carte" style={{ display: "block", width: "100%", ...varCouleur(e.couleur) }} onClick={() => aller({ nom: "espace", id: e.id })}>
                  <span style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 600 }}>
                    <Pastille espace={e} />{e.nom}
                    {a && a.fait !== null && <span className="t3" style={{ marginLeft: "auto", fontWeight: 400, fontSize: "var(--fs-13)" }}>{a.fait} / {a.total} {a.unite}</span>}
                  </span>
                  {a && a.fait !== null && <span className="barre" style={{ display: "block" }}><i style={{ width: `${Math.min(100, (a.fait / a.total) * 100)}%` }} /></span>}
                </button>
              );
            })}
            {liste.length === 0 && <p className="vide">Sport, écriture, comptes, job : ajoute ce qui compte pour toi en dehors des cours.</p>}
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
    </div>
  );
}
