/**
 * Fiche d'une tâche : tout se modifie sur place, sans « Enregistrer ».
 * Titre, cours, échéance, durée, étapes, « à faire après », puis laisser tomber ou supprimer.
 */
import { ChampSiAlors } from "./SiAlors";
import { ChoixType, demanderTempsPasse, PropositionDuree } from "../durees/durees";
import { useState } from "react";
import { Check, Timer, X } from "lucide-react";
import { focusPour } from "./Focus";
import {
  ajouterJours, avancement, bloquantes, creeraitCycle, descendants, laisserTomber, supprimerTache,
} from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dateLocale, dateLocaleDe, heureCourte, isoLocal, jourAbrege, jourCourt } from "../donnees/temps";
import { annoncer } from "./Annonce";
import { Pastille } from "./communs";
import { SousTaches } from "./SousTaches";
import { echeanceLisible, enHeures, minutesPlanifiees } from "./TacheLigne";
import type { Aller } from "../navigation";

const DUREES = [30, 60, 120, 240];

export function FicheTache({ id, fermer, aller }: { id: string; fermer: () => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const t = etat.taches.find((x) => x.id === id);
  const [titre, setTitre] = useState(t?.titre ?? "");
  const [ajoutDep, setAjoutDep] = useState(false);
  if (!t) return null;

  const maj = (champs: Parameters<typeof envoyer>[0] extends infer A ? A extends { type: "maj_tache"; champs: infer C } ? C : never : never) =>
    envoyer({ type: "maj_tache", id, champs });
  const actifs = etat.espaces.filter((e) => !e.archive);
  const av = avancement(etat.taches, id);
  const bloq = bloquantes(etat.taches, t);
  const prevu = minutesPlanifiees(id, etat.creneaux);
  const besoin = t.dureeEstimee ?? 60;
  const maintenant = new Date().toISOString();
  const futures = etat.creneaux.filter((c) => c.tacheId === id && Date.parse(c.fin) > Date.now()).sort((a, b) => b.debut.localeCompare(a.debut));

  // Échéance : raccourcis lisibles, l'heure reste facultative (23:59 = « dans la journée »).
  const auj = dateLocale();
  const vendredi = ajouterJours(auj, ((5 - new Date().getDay() + 7) % 7) || 7);
  const jourEch = t.echeance ? dateLocaleDe(t.echeance) : "";
  const heureEch = t.echeance ? heureCourte(t.echeance) : "";
  const poserEcheance = (jour: string, heure = heureEch || "23:59") => maj({ echeance: isoLocal(jour, heure) });

  const candidatsDep = etat.taches.filter((x) => !x.parentId && x.id !== id && x.etat !== "fait" && x.etat !== "abandonne"
    && !t.dependances.includes(x.id) && !descendants(etat.taches, id).some((d) => d.id === x.id));

  const retirer = (mode: "supprimer" | "laisser") => {
    const avant = { taches: etat.taches, creneaux: etat.creneaux };
    const r = (mode === "supprimer" ? supprimerTache : laisserTomber)(etat.taches, etat.creneaux, id, maintenant);
    envoyer({ type: "remplacer_taches", taches: r.taches, creneaux: r.creneaux });
    fermer();
    const details = [
      r.creneauxRetires.length ? `${r.creneauxRetires.length} séance${r.creneauxRetires.length > 1 ? "s" : ""} à venir retirée${r.creneauxRetires.length > 1 ? "s" : ""}` : "",
      r.liberees.length ? `${r.liberees.map((x) => `« ${x.titre} »`).join(", ")} n'attend plus` : "",
    ].filter(Boolean).join(" · ");
    annoncer(`« ${t.titre} » ${mode === "supprimer" ? "supprimée" : "laissée de côté"}${details ? ` · ${details}` : ""}.`,
      { libelle: "Annuler", faire: () => envoyer({ type: "remplacer_taches", ...avant }) });
  };

  const sousTaches = descendants(etat.taches, id).filter((x) => x.etat !== "abandonne");
  const toutFait = av && av.faites === av.total && t.etat !== "fait";

  return (
    <aside className="panneau fiche-tache" aria-label={`Tâche ${t.titre}`}>
      <div className="entete">
        <button className="coche" role="checkbox" aria-checked={t.etat === "fait"} aria-label={t.etat === "fait" ? "Rouvrir la tâche" : "Marquer comme faite"}
          onClick={() => { envoyer({ type: "etat_tache", id, etat: t.etat === "fait" ? "a_faire" : "fait" }); if (t.etat !== "fait") demanderTempsPasse(t); }}>
          {t.etat === "fait" && <Check className="ico" style={{ width: 13, height: 13, strokeWidth: 2.5 }} />}
        </button>
        <textarea className="titre-tache" rows={1} value={titre} aria-label="Titre de la tâche"
          onChange={(e) => { const v = e.target.value.replace(/[\r\n]+/g, " "); setTitre(v); if (v.trim()) maj({ titre: v }); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
          onBlur={() => { if (!titre.trim()) setTitre(t.titre); }} />
        {t.etat !== "fait" && <button className="btn discret" onClick={() => { envoyer({ type: "focus_demarrer", focus: focusPour(t.titre, { tacheId: t.id, ...(t.espaceId ? { espaceId: t.espaceId } : {}) }) }); fermer(); }} title="Un bloc de travail sans distraction, minuteur et idées mises de côté"><Timer className="ico" />Focus</button>}
        <button className="btn icone discret" onClick={fermer} aria-label="Fermer"><X className="ico" /></button>
      </div>

      {toutFait && (
        <div className="suggestion">
          Toutes les étapes sont faites.
          <button className="btn principal" onClick={() => { envoyer({ type: "etat_tache", id, etat: "fait" }); demanderTempsPasse(t); }}>Cocher la tâche</button>
        </div>
      )}
      {bloq.length > 0 && (
        <p className="attente">En attente de {bloq.map((b) => `« ${b.titre} »`).join(", ")}. Tu peux quand même avancer.</p>
      )}

      <div className="champ"><span className="etiquette">Cours</span>
        <div className="puces">
          <button className="puce" aria-pressed={!t.espaceId} onClick={() => maj({ espaceId: null })}>Aucun</button>
          {actifs.map((e) => <button key={e.id} className="puce" aria-pressed={t.espaceId === e.id} onClick={() => maj({ espaceId: e.id })}><Pastille espace={e} />{e.nom}</button>)}
        </div>
      </div>

      <div className="champ"><span className="etiquette">Échéance · {echeanceLisible(t)}</span>
        <div className="puces">
          <button className="puce" aria-pressed={jourEch === auj} onClick={() => poserEcheance(auj)}>Aujourd'hui</button>
          <button className="puce" aria-pressed={jourEch === ajouterJours(auj, 1)} onClick={() => poserEcheance(ajouterJours(auj, 1))}>Demain</button>
          <button className="puce" aria-pressed={jourEch === vendredi} onClick={() => poserEcheance(vendredi)}>{jourAbrege(vendredi)} {jourCourt(vendredi)}</button>
          <input className="puce" type="date" value={jourEch} aria-label="Choisir la date" onChange={(e) => e.target.value && poserEcheance(e.target.value)} />
          {t.echeance && <input className="puce" type="time" step={900} value={heureEch === "23:59" ? "" : heureEch} aria-label="Heure (facultative)"
            onChange={(e) => poserEcheance(jourEch, e.target.value || "23:59")} />}
          {t.echeance && <button className="puce discrete" onClick={() => maj({ echeance: null })}>Sans échéance</button>}
        </div>
      </div>

      <div className="champ"><span className="etiquette">Durée estimée · {enHeures(besoin)}{prevu ? ` · ${enHeures(prevu)} planifiées` : ""}</span>
        <div className="puces">
          {DUREES.map((m) => <button key={m} className="puce" aria-pressed={besoin === m} onClick={() => maj({ dureeEstimee: m, dureeCorrigee: null })}>{enHeures(m)}</button>)}
          <input className="puce" type="number" min={15} step={15} value={DUREES.includes(besoin) ? "" : besoin} placeholder="min" aria-label="Autre durée en minutes"
            onChange={(e) => { const v = Number(e.target.value); if (v >= 15) maj({ dureeEstimee: v, dureeCorrigee: null }); }} />
          <ChoixType tache={t} changer={(x) => maj({ typeTache: x })} />
        </div>
        <PropositionDuree tache={t} prevoir={(m) => maj({ dureeEstimee: m, dureeCorrigee: true })} />
        {prevu > besoin && futures.length > 0 && (
          <div className="suggestion">
            {enHeures(prevu)} planifiées pour {enHeures(besoin)} estimées.
            <button className="btn" onClick={() => {
              let trop = prevu - besoin;
              const retirees = new Set<string>();
              for (const c of futures) { if (trop <= 0) break; retirees.add(c.id); trop -= (Date.parse(c.fin) - Date.parse(c.debut)) / 60000; }
              envoyer({ type: "remplacer_taches", taches: etat.taches, creneaux: etat.creneaux.filter((c) => !retirees.has(c.id)) });
              annoncer(`${retirees.size} séance${retirees.size > 1 ? "s" : ""} retirée${retirees.size > 1 ? "s" : ""}.`);
            }}>Retirer les séances en trop</button>
          </div>
        )}
        {prevu < besoin && prevu > 0 && t.etat !== "fait" && (
          <div className="suggestion">
            Il reste {enHeures(besoin - prevu)} à placer.
            <button className="btn" onClick={() => { fermer(); aller({ nom: "planning" }); }}>Planifier le reste</button>
          </div>
        )}
      </div>

      <div className="champ"><span className="etiquette">Étapes{av ? ` · ${av.faites}/${av.total}` : ""}</span>
        {av && <div className="avancement" role="progressbar" aria-valuemin={0} aria-valuemax={av.total} aria-valuenow={av.faites} aria-label="Avancement"><i style={{ width: `${(av.faites / av.total) * 100}%` }} /></div>}
        <SousTaches racine={t} />
      </div>

      <div className="champ"><span className="etiquette">À faire après</span>
        <div className="puces">
          {t.dependances.map((d) => {
            const x = etat.taches.find((y) => y.id === d);
            if (!x) return null;
            return (
              <span key={d} className={`puce${x.etat === "fait" ? " faite" : ""}`}>
                {x.etat === "fait" && <Check className="ico" style={{ width: 12, height: 12 }} />}{x.titre}
                <button className="retirer" aria-label={`Ne plus attendre ${x.titre}`} onClick={() => maj({ dependances: t.dependances.filter((y) => y !== d) })}><X className="ico" style={{ width: 12, height: 12 }} /></button>
              </span>
            );
          })}
          {ajoutDep ? (
            <select autoFocus className="puce" aria-label="Tâche à terminer avant" defaultValue=""
              onBlur={() => setAjoutDep(false)}
              onChange={(e) => {
                const dep = e.target.value;
                setAjoutDep(false);
                if (!dep) return;
                if (creeraitCycle(etat.taches, id, dep)) { annoncer("Impossible : cette tâche attend déjà celle-ci, cela ferait une boucle."); return; }
                maj({ dependances: [...t.dependances, dep] });
              }}>
              <option value="">Choisir une tâche…</option>
              {candidatsDep.map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}
            </select>
          ) : candidatsDep.length > 0 && <button className="puce ajout" onClick={() => setAjoutDep(true)}>+ Une tâche à finir avant</button>}
        </div>
      </div>

      <ChampSiAlors tache={t} enregistrer={(s) => maj({ siAlors: s })} />

      <div className="pied-fiche">
        <button className="btn discret" onClick={() => retirer("laisser")} title="Elle sort des listes, son historique reste.">Laisser tomber</button>
        <button className="btn discret" onClick={() => retirer("supprimer")}>Supprimer{sousTaches.length ? ` (avec ${sousTaches.length} étape${sousTaches.length > 1 ? "s" : ""})` : ""}</button>
      </div>
    </aside>
  );
}

