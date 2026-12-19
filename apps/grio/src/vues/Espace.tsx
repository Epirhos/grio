import { Plus } from "lucide-react";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { Pastille } from "../composants/communs";
import { dateLocaleDe, heureCourte, jourAbrege, joursDeLaSemaine, lundiCourant } from "../donnees/temps";
import type { Aller } from "../navigation";
import { avancementHebdo } from "./Classeur";
import { TacheLigne } from "../composants/TacheLigne";

export function VueEspace({ id, aller, nouvelleNote, modifier }: { id: string; aller: Aller; nouvelleNote: (espaceId: string) => void; modifier: (id: string) => void }) {
  const { etat } = useEtat();
  const e = etat.espaces.find((x) => x.id === id);
  if (!e) return <div className="page"><p className="vide">Cet espace n'existe plus.</p></div>;

  const jours = new Set(joursDeLaSemaine(lundiCourant()));
  const creneaux = etat.creneaux
    .filter((c) => c.espaceId === id && jours.has(dateLocaleDe(c.debut)))
    .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  const notes = etat.notes.filter((n) => n.espaceId === id);
  const a = avancementHebdo(e, etat.creneaux);
  const activite = estActivite(e);

  return (
    <div className="page">
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: activite ? "activites" : "cours" })}>Classeur</button> / {activite ? "Activités" : "Cours"}
      </p>
      <div className="entete" style={{ marginTop: "var(--sp-2)" }}>
        <h1 style={{ display: "flex", alignItems: "center", gap: 12 }}><Pastille espace={e} />{e.nom}</h1>
        <div className="droite">
          <button className="btn discret" onClick={() => modifier(id)}>Modifier</button>
          <button className="btn" onClick={() => nouvelleNote(id)}><Plus className="ico" />Nouvelle note</button>
        </div>
      </div>
      {e.archive && <p className="t3" style={{ fontSize: "var(--fs-13)" }}>Archivé : masqué du Classeur et de la barre latérale. « Modifier » pour le restaurer.</p>}
      {a && a.fait !== null && <p className="sous-titre">Objectif de la semaine : {a.fait} / {a.total} {a.unite}</p>}

      <section className="bloc">
        <span className="etiquette">Cette semaine</span>
        {creneaux.length ? (
          <div className="lignes">
            {creneaux.map((c) => (
              <div key={c.id} className="ligne"><span className="t3" style={{ width: 36, textTransform: "capitalize" }}>{jourAbrege(dateLocaleDe(c.debut))}</span>{c.titre}<span className="fin">{heureCourte(c.debut)} – {heureCourte(c.fin)}</span></div>
            ))}
          </div>
        ) : <p className="vide">Rien de prévu cette semaine.</p>}
      </section>

      <section className="bloc">
        <span className="etiquette">Tâches</span>
        {etat.taches.filter((t) => t.espaceId === id && t.etat !== "abandonne").length ? (
          <div className="lignes">{etat.taches.filter((t) => t.espaceId === id && t.etat !== "abandonne").map((t) => <TacheLigne key={t.id} tache={t} />)}</div>
        ) : <p className="vide">Aucune tâche. « Ajouter » (Ctrl N) en crée une en une ligne.</p>}
      </section>

      <section className="bloc">
        <span className="etiquette">Notes</span>
        {notes.length ? (
          <div className="lignes">
            {notes.map((n) => (
              <button key={n.id} className="ligne" onClick={() => aller({ nom: "note", id: n.id })}>{n.titre || "Sans titre"}<span className="fin">{new Date(n.modifieLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></button>
            ))}
          </div>
        ) : <p className="vide">Aucune note. « Nouvelle note » en crée une, rangée ici.</p>}
      </section>
    </div>
  );
}
