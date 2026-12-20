import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { SectionPublications } from "../publications/Publications";
import { dateLocaleDe, heureCourte, jourAbrege, joursDeLaSemaine, lundiCourant } from "../donnees/temps";
import type { Aller } from "../navigation";
import { avancementHebdo } from "./Classeur";
import { EnteteEspace, ObjectifPhrase } from "../composants/EnteteEspace";
import { TacheLigne } from "../composants/TacheLigne";
import { titreDeNote } from "@grio/core";
import { CeQueJeSais } from "../bilan/CeQueJeSais";
import { seanceDemandee } from "../navigation";

export function VueEspace({ id, aller, nouvelleNote }: { id: string; aller: Aller; nouvelleNote: (espaceId: string) => void }) {
  const { etat } = useEtat();
  const e = etat.espaces.find((x) => x.id === id);
  if (!e) return <div className="page"><p className="vide">Cet espace n'existe plus.</p></div>;

  const jours = new Set(joursDeLaSemaine(lundiCourant()));
  const creneaux = etat.creneaux
    .filter((c) => c.espaceId === id && jours.has(dateLocaleDe(c.debut)))
    .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  const notes = etat.notes.filter((n) => n.espaceId === id);
  const a = avancementHebdo(e, etat.creneaux, etat.ecritures ?? [], etat.publications ?? []);
  const activite = estActivite(e);

  return (
    <div className="page">
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: activite ? "activites" : "cours" })}>Classeur</button> / {activite ? "Activités" : "Cours"}
      </p>
      <EnteteEspace e={e} nouvelleNote={() => nouvelleNote(id)} apresSuppression={() => aller({ nom: "classeur", onglet: activite ? "activites" : "cours" })} />
      {e.archive && <p className="t3" style={{ fontSize: "var(--fs-13)" }}>Archivé : masqué du Classeur et de la barre latérale. « ··· » puis « Restaurer » pour le retrouver.</p>}
      <ObjectifPhrase e={e} fait={a?.fait ?? null} cours={!activite} />

      {!activite && <CeQueJeSais espaceId={id} aller={aller} ouvert reviser={(l) => { seanceDemandee.cartes = l.map((c) => c.id); aller({ nom: "reviser" }); }} />}

      {activite && e.publications && <SectionPublications e={e} aller={aller} />}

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
        {etat.taches.filter((t) => !t.parentId && t.espaceId === id && t.etat !== "abandonne").length ? (
          <div className="lignes">{etat.taches.filter((t) => !t.parentId && t.espaceId === id && t.etat !== "abandonne").map((t) => <TacheLigne key={t.id} tache={t} />)}</div>
        ) : <p className="vide">Aucune tâche. « Ajouter » (Ctrl N) en crée une en une ligne.</p>}
      </section>

      <section className="bloc">
        <span className="etiquette">Notes</span>
        {notes.length ? (
          <div className="lignes">
            {notes.map((n) => (
              <button key={n.id} className="ligne" onClick={() => aller({ nom: "note", id: n.id })}>{titreDeNote(n)}<span className="fin">{new Date(n.modifieLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></button>
            ))}
          </div>
        ) : <p className="vide">Aucune note. « Nouvelle note » en crée une, rangée ici.</p>}
      </section>
    </div>
  );
}
