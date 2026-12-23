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
import { Pastille, varCouleur } from "../composants/communs";

export function VueEspace({ id, aller, nouvelleNote }: { id: string; aller: Aller; nouvelleNote: (espaceId: string) => void }) {
  const { etat } = useEtat();
  const e = etat.espaces.find((x) => x.id === id);
  if (!e) return <div className="page"><p className="vide">Cet espace n'existe plus.</p></div>;

  const jours = new Set(joursDeLaSemaine(lundiCourant()));
  // Une activité regroupe ses sous-activités (J48) : leur semaine s'affiche avec la sienne.
  const sous = etat.espaces.filter((x) => x.parentId === id && !x.archive);
  const famille = new Set([id, ...sous.map((x) => x.id)]);
  const parent = e.parentId ? etat.espaces.find((x) => x.id === e.parentId) : undefined;
  const creneaux = etat.creneaux
    .filter((c) => !!c.espaceId && famille.has(c.espaceId) && jours.has(dateLocaleDe(c.debut)))
    .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  const notes = etat.notes.filter((n) => n.espaceId === id);
  const a = avancementHebdo(e, etat.creneaux, etat.ecritures ?? [], etat.publications ?? []);
  const activite = estActivite(e);

  return (
    <div className="page">
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: activite ? "activites" : "cours" })}>Classeur</button> / {activite ? "Activités" : "Cours"}
        {parent && <> / <button onClick={() => aller({ nom: "espace", id: parent.id })}>{parent.nom}</button></>}
      </p>
      <EnteteEspace e={e} nouvelleNote={() => nouvelleNote(id)} apresSuppression={() => aller({ nom: "classeur", onglet: activite ? "activites" : "cours" })} />
      {e.archive && <p className="t3" style={{ fontSize: "var(--fs-13)" }}>Archivé : masqué du Classeur et de la barre latérale. « ··· » puis « Restaurer » pour le retrouver.</p>}
      <ObjectifPhrase e={e} fait={a?.fait ?? null} cours={!activite} />

      {!activite && <CeQueJeSais espaceId={id} aller={aller} ouvert reviser={(l) => { seanceDemandee.cartes = l.map((c) => c.id); aller({ nom: "reviser" }); }} />}

      {activite && e.publications && <SectionPublications e={e} aller={aller} />}

      {(() => {
        // Objectifs regroupés (J51) : l'activité et ses sous-activités, d'un seul coup d'œil.
        if (!sous.length) return null;
        const lignes = [e, ...sous].map((x) => ({ x, av: avancementHebdo(x, etat.creneaux, etat.ecritures ?? [], etat.publications ?? []) }))
          .filter((l): l is { x: typeof e; av: NonNullable<typeof l.av> } => !!l.av && l.av.total > 0);
        if (!lignes.length) return null;
        const atteints = lignes.filter((l) => l.av.fait >= l.av.total).length;
        return (
          <section className="bloc objectifs-groupe">
            <span className="etiquette">Objectifs de la semaine · {atteints} sur {lignes.length} atteint{atteints > 1 ? "s" : ""}</span>
            <div className="lignes">
              {lignes.map(({ x, av }) => (
                <button key={x.id} className="ligne ligne-objectif" style={varCouleur(x.couleur)} onClick={() => x.id !== id && aller({ nom: "espace", id: x.id })} disabled={x.id === id}>
                  <Pastille espace={x} /><span className="nom">{x.id === id ? `${x.nom} (ensemble)` : x.nom}</span>
                  <span className="jauge-sous" aria-hidden="true"><i style={{ width: `${Math.min(100, (av.fait / av.total) * 100)}%` }} /></span>
                  <span className="fin">{av.libelle}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })()}

      {sous.length > 0 && (
        <section className="bloc">
          <span className="etiquette">Sous-activités · {sous.length}</span>
          <div className="cartes-sous">
            {sous.map((x) => {
              const cs = etat.creneaux.filter((c) => c.espaceId === x.id);
              const semaine = cs.filter((c) => jours.has(dateLocaleDe(c.debut)));
              const minutes = semaine.reduce((m, c) => m + Math.max(0, (Date.parse(c.fin) - Date.parse(c.debut)) / 60000), 0);
              const prochain = cs.filter((c) => Date.parse(c.debut) > Date.now()).sort((a, b) => a.debut.localeCompare(b.debut))[0];
              const ax = avancementHebdo(x, etat.creneaux, etat.ecritures ?? [], etat.publications ?? []);
              const nbNotes = etat.notes.filter((n) => n.espaceId === x.id).length;
              const nbTaches = etat.taches.filter((t) => t.espaceId === x.id && !t.parentId && t.etat !== "fait" && t.etat !== "abandonne").length;
              return (
                <button key={x.id} className="carte-sous" style={varCouleur(x.couleur)} onClick={() => aller({ nom: "espace", id: x.id })}>
                  <span className="tete-sous"><Pastille espace={x} /><b>{x.nom}</b></span>
                  <span className="t2">{minutes ? `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h` : ""}${minutes % 60 ? ` ${Math.round(minutes % 60)} min` : ""} cette semaine`.trim() : "Rien cette semaine"}</span>
                  {ax && ax.total > 0 && <span className="jauge-sous" aria-label={ax.libelle}><i style={{ width: `${Math.min(100, (ax.fait / ax.total) * 100)}%` }} /></span>}
                  <span className="t3">{prochain ? `Prochaine fois : ${jourAbrege(dateLocaleDe(prochain.debut))} ${heureCourte(prochain.debut)}` : "Pas de prochaine séance"}{nbTaches ? ` · ${nbTaches} tâche${nbTaches > 1 ? "s" : ""}` : ""}{nbNotes ? ` · ${nbNotes} note${nbNotes > 1 ? "s" : ""}` : ""}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="bloc">
        <span className="etiquette">Cette semaine</span>
        {creneaux.length ? (
          <div className="lignes">
            {creneaux.map((c) => (
              <div key={c.id} className="ligne"><span className="t3" style={{ width: 36, textTransform: "capitalize" }}>{jourAbrege(dateLocaleDe(c.debut))}</span>{c.espaceId !== id && <Pastille espace={etat.espaces.find((x) => x.id === c.espaceId)} />}{c.titre}<span className="fin">{heureCourte(c.debut)} – {heureCourte(c.fin)}</span></div>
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
