import type { ReactNode } from "react";
import { demanderTempsPasse, useBesoin } from "../durees/durees";
import { Check } from "lucide-react";
import { avancement, bloquantes, supprimerTache, type Tache } from "@grio/core";
import { ouvrirMenu, type ElementMenu } from "./MenuContexte";
import { annoncer } from "./Annonce";
import { demandePlacement } from "../navigation";
import { useOuvrirTache } from "../etat/fiche";
import { useEtat } from "../etat/magasin";
import { dateLocaleDe, dureeMinutes, heureCourte, jourAbrege, jourCourt } from "../donnees/temps";
import { Pastille } from "./communs";

export const ouverte = (t: Tache) => t.etat === "a_faire" || t.etat === "en_cours";

/** Minutes de travail déjà placées dans le Planning pour une tâche. */
export function minutesPlanifiees(tacheId: string, creneaux: ReturnType<typeof useEtat>["etat"]["creneaux"]) {
  return creneaux.filter((c) => c.tacheId === tacheId).reduce((s, c) => s + dureeMinutes(c), 0);
}

export const enHeures = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, "0")}` : ""}` : `${min} min`;

/** Échéance lisible, jamais en rouge : « pour jeu. 24 déc., 18:00 ». */
export function echeanceLisible(t: Tache) {
  if (!t.echeance) return "Sans échéance";
  const d = dateLocaleDe(t.echeance);
  const h = heureCourte(t.echeance);
  return `Pour ${jourAbrege(d)} ${jourCourt(d)}${h !== "23:59" ? `, ${h}` : ""}`;
}

/** Actions d'une tâche (clic droit, appui long) : ouvrir, cocher, planifier, supprimer (avec Annuler). */
export function useActionsTache() {
  const { etat, envoyer } = useEtat();
  const ouvrir = useOuvrirTache();
  return (t: Tache, aller?: (r: { nom: "planning" }) => void): ElementMenu[] => {
    const fait = t.etat === "fait";
    const supprimer = () => {
      const avant = { taches: etat.taches, creneaux: etat.creneaux };
      const r = supprimerTache(etat.taches, etat.creneaux, t.id, new Date().toISOString());
      envoyer({ type: "remplacer_taches", taches: r.taches, creneaux: r.creneaux });
      annoncer(`« ${t.titre} » supprimée${r.creneauxRetires.length ? ` · ${r.creneauxRetires.length} séance${r.creneauxRetires.length > 1 ? "s" : ""} retirée${r.creneauxRetires.length > 1 ? "s" : ""}` : ""}.`,
        { libelle: "Annuler", faire: () => envoyer({ type: "remplacer_taches", ...avant }) });
    };
    return [
      { libelle: "Ouvrir", faire: () => ouvrir(t.id) },
      { libelle: fait ? "Rouvrir" : "Marquer comme faite", faire: () => { envoyer({ type: "etat_tache", id: t.id, etat: fait ? "a_faire" : "fait" }); if (!fait) demanderTempsPasse(t); } },
      ...(!fait && aller ? [{ libelle: "Placer dans le Planning", faire: () => { demandePlacement.id = t.id; aller({ nom: "planning" }); } }] : []),
      { libelle: "Supprimer", faire: supprimer, doux: true },
    ];
  };
}

export function TacheLigne({ tache, choisie, onChoisir, actions }: { tache: Tache; choisie?: boolean; onChoisir?: () => void; actions?: ReactNode }) {
  const { etat, envoyer } = useEtat();
  const espace = etat.espaces.find((e) => e.id === tache.espaceId);
  const fait = tache.etat === "fait";
  const prevu = minutesPlanifiees(tache.id, etat.creneaux);
  const b = useBesoin()(tache);
  const besoin = b.minutes;
  const ouvrir = useOuvrirTache();
  const av = avancement(etat.taches, tache.id);
  const attend = fait ? [] : bloquantes(etat.taches, tache);
  const actionsDe = useActionsTache();
  return (
    <div onContextMenu={(e) => ouvrirMenu(e, actionsDe(tache))} className={`tache-ligne${choisie ? " choisie" : ""}${attend.length ? " en-attente" : ""}`}>
      <button className="coche" role="checkbox" aria-checked={fait} aria-label={fait ? "Rouvrir la tâche" : "Marquer comme faite"}
        onClick={() => { envoyer({ type: "etat_tache", id: tache.id, etat: fait ? "a_faire" : "fait" }); if (!fait) demanderTempsPasse(tache); }}>
        {fait && <Check className="ico" style={{ width: 13, height: 13, strokeWidth: 2.5 }} />}
      </button>
      <button className="infos" onClick={onChoisir ?? (() => ouvrir(tache.id))} aria-label={onChoisir ? undefined : `Ouvrir la tâche ${tache.titre}`}>
        <span style={{ display: "flex", gap: 8, alignItems: "center", textDecoration: fait ? "line-through" : "none", color: fait ? "var(--text-3)" : undefined }}>
          <Pastille espace={espace} />{tache.titre}
        </span>
        <small>
          {echeanceLisible(tache)} · {prevu ? `${enHeures(Math.min(prevu, besoin))} / ${enHeures(besoin)} planifiées` : `≈ ${enHeures(besoin)} à planifier${b.facteur ? ` (${enHeures(b.estimee)} prévue${b.estimee >= 120 ? "s" : ""} × ${b.facteur.facteur.toLocaleString("fr-FR")})` : ""}`}
          {av && <> · <span className="mini-avancement" aria-label={`${av.faites} étapes faites sur ${av.total}`}><i style={{ width: `${(av.faites / av.total) * 100}%` }} /></span>{av.faites}/{av.total}</>}
          {attend.length > 0 && <> · après « {attend[0]!.titre} »{attend.length > 1 ? ` et ${attend.length - 1} autre${attend.length > 2 ? "s" : ""}` : ""}</>}
        </small>
      </button>
      {actions && <span className="fin">{actions}</span>}
    </div>
  );
}
