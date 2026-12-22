import { Fragment, useState, type ReactNode } from "react";
import { AstuceCapture } from "../capture/ReglagesCapture";
import { Clock, Settings } from "lucide-react";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import { dateLocale, dateLocaleDe, heureCourte, heureDecimale, jourLong } from "../donnees/temps";
import type { Aller } from "../navigation";
import { echeanceLisible, ouverte, TacheLigne } from "../composants/TacheLigne";
import { useFileDuJour } from "./Reviser";
import { focusPour } from "../composants/Focus";
import { Couverture } from "../composants/Couverture";
import { estPresence, nomSection, sectionsAccueil, type IdSection } from "@grio/core";
import { useApparence } from "../composants/Apparence";
import { nouvelId } from "../etat/magasin";
import { CarteRevue, ouvrirRevue, useSemaineARevoir } from "../revue/Revue";
import { BlocEchauffement } from "../echauffement/Echauffement";
import { LigneSiAlors } from "../composants/SiAlors";
import { Journee } from "../composants/Journee";

export function Aujourdhui({ aller, ajouter }: { aller: Aller; ajouter: () => void }) {
  const apparence = useApparence();
  const { etat, envoyer } = useEtat();
  const revision = useFileDuJour();
  const semaineRevue = useSemaineARevoir();
  const aujourdhui = dateLocale();
  const maintenant = Date.now();
  const espace = (id?: string) => etat.espaces.find((e) => e.id === id);

  const duJour = etat.creneaux
    // Aussi ce qui a commencé hier soir et dure encore (travail de nuit, soirée qui déborde).
    .filter((c) => dateLocaleDe(c.debut) === aujourdhui || (Date.parse(c.debut) <= maintenant && Date.parse(c.fin) > maintenant))
    .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  const prochain = duJour.find((c) => Date.parse(c.fin) > maintenant);
  const ensuite = duJour.filter((c) => c !== prochain && Date.parse(c.fin) > maintenant);
  const ceSoir = duJour.filter((c) => heureDecimale(c.debut) >= 17 && estActivite(espace(c.espaceId) ?? { type: "matiere" }));

  // En cours ou à venir (J48) : « Prochain pas » ne doit pas mentir sur ce qui se passe maintenant.
  const enCours = !!prochain && Date.parse(prochain.debut) <= maintenant;
  const presence = !!prochain && estPresence(prochain, espace(prochain.espaceId));
  const avancement = prochain && enCours ? Math.min(1, (maintenant - Date.parse(prochain.debut)) / Math.max(1, Date.parse(prochain.fin) - Date.parse(prochain.debut))) : 0;
  const resteMin = prochain ? Math.max(0, Math.round((Date.parse(prochain.fin) - maintenant) / 60000)) : 0;
  const reste = resteMin >= 60 ? `${Math.floor(resteMin / 60)} h${resteMin % 60 ? ` ${String(resteMin % 60).padStart(2, "0")}` : ""}` : `${resteMin} min`;
  const tacheDuProchain = prochain?.tacheId ? etat.taches.find((t) => t.id === prochain.tacheId) : undefined;
  // Les tâches à rendre dans les 7 jours, ou sans échéance : jamais de rouge, juste l'ordre.
  const dans7j = new Date(Date.now() + 7 * 86400000).toISOString();
  const aFaire = etat.taches
    .filter((t) => !t.parentId && ouverte(t) && (!t.echeance || t.echeance <= dans7j))
    .sort((a, b) => (a.echeance ?? "9999").localeCompare(b.echeance ?? "9999"))
    .slice(0, 5);

  // Accueil à la carte (J43) : sections dans l'ordre choisi, masquables et renommables.
  const sections = sectionsAccueil(apparence.identite);
  const nom = (id: IdSection) => nomSection(sections.find((x) => x.id === id) ?? { id, visible: true });
  const blocs: Record<IdSection, ReactNode> = {
    echauffement: <BlocEchauffement aller={aller} />,
    prochain: (
      <section className="bloc">
        <span className="etiquette">{prochain && enCours ? "En ce moment" : nom("prochain")}</span>
        {prochain ? (
          <div className="prochain" style={varCouleur(espace(prochain.espaceId)?.couleur)}>
            <div className="meta">
              <span><Pastille espace={espace(prochain.espaceId)} />{espace(prochain.espaceId)?.nom ?? "Sans espace"}</span>
              <span><Clock className="ico" />{heureCourte(prochain.debut)} – {heureCourte(prochain.fin)}</span>
            </div>
            <h3>{presence && enCours ? <>Tu es en {espace(prochain.espaceId)?.nom ?? prochain.titre}</> : prochain.titre}</h3>
            {enCours && (
              <div className="avancement-creneau" role="progressbar" aria-label="Temps écoulé" aria-valuenow={Math.round(avancement * 100)} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${avancement * 100}%` }} /><span className="t3">Encore {reste} · jusqu'à {heureCourte(prochain.fin)}</span>
              </div>
            )}
            {tacheDuProchain && <p className="t3" style={{ fontSize: "var(--fs-13)", marginTop: 4 }}>{echeanceLisible(tacheDuProchain)}</p>}
            <LigneSiAlors texte={tacheDuProchain?.siAlors} />
            {etat.reprise && (
              <div className="reprise"><span className="etiquette" style={{ display: "block" }}>Où tu en étais</span>« {etat.reprise} »</div>
            )}
            <div className="actions">
              {presence ? (
                <span className="t3" style={{ fontSize: "var(--fs-13)" }}>{enCours ? "Une idée pendant ce temps ? Alt + Maj + Espace la garde pour plus tard." : `Rien à démarrer : tu y seras à ${heureCourte(prochain.debut)}.`}</span>
              ) : <button className="btn principal" onClick={() => envoyer({ type: "focus_demarrer", focus: focusPour(prochain.titre, { ...(tacheDuProchain ? { tacheId: tacheDuProchain.id } : {}), ...(prochain.espaceId ? { espaceId: prochain.espaceId } : {}) }) })}>{estActivite(espace(prochain.espaceId) ?? { type: "matiere" }) ? "C'est parti" : "Commencer · focus 25 min"}</button>}
              <button className="btn discret" onClick={() => aller({ nom: "planning" })}>Voir la semaine</button>
            </div>
          </div>
        ) : (
          <p className="vide">Plus rien de prévu aujourd'hui. Prépare demain dans le Planning, ou repose-toi.</p>
        )}
      </section>
    ),
    afaire: (
      <section className="bloc">
        <div className="etiquette-ligne"><span className="etiquette">{nom("afaire")}</span>
          <span><button className="btn discret" onClick={() => aller({ nom: "taches" })}>Toutes les tâches ({etat.taches.filter((t) => !t.parentId && ouverte(t)).length})</button><button className="btn discret" onClick={ajouter}>+ Tâche</button></span></div>
        {aFaire.length ? (
          <div className="lignes">
            {aFaire.map((t) => <TacheLigne key={t.id} tache={t} actions={<button className="btn discret" onClick={() => aller({ nom: "planning" })}>Planifier</button>} />)}
          </div>
        ) : <p className="vide">Aucune tâche cette semaine. Une tâche, c'est ce que tu dois faire ou rendre (un DM, un exposé, réviser un contrôle) ; Grio lui trouve du temps entre tes créneaux. <button className="btn discret" onClick={ajouter}>Ajouter une tâche</button></p>}
      </section>
    ),
    reviser: revision.file.length > 0 && (
        <section className="bloc">
          <button className="ligne bloc-reviser" onClick={() => aller({ nom: "reviser" })}>
            <span className="titre"><b>{nom("reviser")}</b> · {revision.file.length} carte{revision.file.length > 1 ? "s" : ""}</span>
            <span className="fin">≈ {revision.minutes} min</span>
          </button>
        </section>
      ),
    parking: (etat.parking ?? []).length > 0 && (
        <section className="bloc">
          <span className="etiquette">{nom("parking")} · {(etat.parking ?? []).length}</span>
          <div className="lignes">
            {(etat.parking ?? []).map((i) => (
              <div key={i.id} className="ligne idee-parquee">
                <span className="titre">{i.texte}{i.pendant && <span className="t3"> · pendant « {i.pendant} »</span>}</span>
                <span className="fin">
                  <button className="btn discret" onClick={() => { envoyer({ type: "creer_tache", tache: { id: nouvelId(), titre: i.texte, etat: "a_faire", dependances: [], notionIds: [], assignees: [] } }); envoyer({ type: "retirer_idee", id: i.id }); }}>En tâche</button>
                  <button className="btn discret" onClick={() => envoyer({ type: "retirer_idee", id: i.id })}>Effacer</button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ),
    cesoir: ceSoir.length > 0 && (
        <section className="bloc">
          <span className="etiquette">{nom("cesoir")}</span>
          <div className="lignes">
            {ceSoir.map((c) => (
              <div key={c.id} className="ligne"><Pastille espace={espace(c.espaceId)} />{c.titre}<span className="fin">{heureCourte(c.debut)}</span></div>
            ))}
          </div>
        </section>
      ),
    ensuite: <Journee creneaux={ensuite} titre={nom("ensuite")} aller={aller} />,
  };

  return (
    <div className="page">
      <Couverture actions={<button className="btn icone reglages-mobile" onClick={() => window.dispatchEvent(new Event("grio:reglages"))} aria-label="Réglages"><Settings className="ico" /></button>} />
      {semaineRevue && <CarteRevue lundi={semaineRevue} ouvrir={() => ouvrirRevue(semaineRevue)} />}
      {sections.filter((x) => x.visible).map((x) => <Fragment key={x.id}>{blocs[x.id]}</Fragment>)}
      <AstuceCapture />
    </div>
  );
}
