/**
 * Réglages · Agendas (J34, ADR 0031) : renommer, recolorer, retirer. Retirer efface les créneaux de l'agenda,
 * avec « Annuler » ; « Mes créneaux » ne se retire pas.
 */
import { useState, type CSSProperties } from "react";
import { agendasDe, AGENDA_MANUEL, COULEURS_AGENDA, type Agenda } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { couleurCss } from "../etat/types";
import { annoncer } from "./Annonce";

export function ReglagesAgendas() {
  const { etat, envoyer } = useEtat();
  const agendas = agendasDe(etat.creneaux, etat.abonnements ?? [], etat.agendas ?? []).filter((a) => a.id === AGENDA_MANUEL || a.nb > 0 || a.abonnement);
  const [noms, setNoms] = useState<Record<string, string>>({});
  if (agendas.length < 2) return <p className="t2">Un seul agenda : tes créneaux. Importe un emploi du temps depuis le Planning pour en ajouter un (école, entreprise, club).</p>;
  const regler = (a: Agenda) => envoyer({ type: "regler_agenda", agenda: a });
  const retirer = (id: string, nom: string) => {
    const creneaux = etat.creneaux.filter((c) => (c.sourceId || AGENDA_MANUEL) === id);
    const abonnement = (etat.abonnements ?? []).find((x) => x.id === id);
    const reglage = (etat.agendas ?? []).find((x) => x.id === id);
    envoyer({ type: "retirer_agenda", id });
    annoncer(`Agenda « ${nom} » retiré (${creneaux.length} créneau${creneaux.length > 1 ? "x" : ""}).`, { libelle: "Annuler", faire: () => {
      if (abonnement) envoyer({ type: "abonner", abonnement, creneaux, espaces: [] });
      else envoyer({ type: "importer_creneaux", sourceId: id, creneaux, espaces: [] });
      if (reglage) regler(reglage);
    } });
  };
  return (
    <div className="reglages-agendas">
      <p className="t2">Chaque agenda a sa couleur dans le Planning ; celle du cours reste prioritaire.</p>
      {agendas.map((a) => (
        <div key={a.id} className="agenda-ligne">
          <i className="point-agenda" style={{ "--a": couleurCss(a.couleur) } as CSSProperties} aria-hidden="true" />
          <input value={noms[a.id] ?? a.nom} maxLength={60} aria-label={`Nom de l'agenda ${a.nom}`}
            onChange={(e) => setNoms({ ...noms, [a.id]: e.target.value })}
            onBlur={() => { const n = (noms[a.id] ?? a.nom).trim(); if (n && n !== a.nom) regler({ id: a.id, nom: n, couleur: a.couleur }); }} />
          <span className="t3">{a.nb} créneau{a.nb > 1 ? "x" : ""}</span>
          {a.id !== AGENDA_MANUEL ? <button className="btn discret petit" onClick={() => retirer(a.id, a.nom)}>Retirer</button> : <span />}
          <div className="nuancier" role="radiogroup" aria-label={`Couleur de ${a.nom}`}>
            {COULEURS_AGENDA.map((c) => (
              <button key={c} role="radio" aria-checked={a.couleur === c} aria-label={c} className="nuance" style={{ "--a": couleurCss(c) } as CSSProperties}
                onClick={() => regler({ id: a.id, nom: a.nom, couleur: c })} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
