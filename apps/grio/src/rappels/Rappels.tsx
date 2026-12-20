/**
 * Rappels (J21) : proposition unique après la première tâche datée, et section Réglages.
 * La permission système n'est demandée qu'après un « oui ».
 */
import { revueOuverte } from "../revue/Revue";
import { useEffect, useState } from "react";
import { isPermissionGranted, requestPermission } from "@tauri-apps/plugin-notification";
import { BUDGET_JOUR, RAPPEL_MASQUE } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import { annoncer } from "../composants/Annonce";
import { dateLocale } from "../donnees/temps";
import { ecrireReglagesRappels, lireJournalRappels, lireReglagesRappels, type ReglagesRappels as R } from "./reglages";

/** Comme dans la notification : la veille au soir, l'échéance se lit « Demain … ». */
function quandEcheance(iso: string): string {
  const d = new Date(iso);
  const h = d.getMinutes() ? `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}` : `${d.getHours()} h`;
  return `${dateLocale(d) === dateLocale() ? "Aujourd'hui" : "Demain"} ${h}`;
}

const mobile = () => /android|iphone|ipad/i.test(navigator.userAgent);
const NOTE_ORDI = "Sur ordinateur : seulement quand Grio est ouvert ou garde sa place près de l'horloge.";

async function activer(r: R): Promise<boolean> {
  const ok = (await isPermissionGranted().catch(() => false)) || (await requestPermission().catch(() => "denied")) === "granted";
  if (!ok) { annoncer("Les notifications sont bloquées pour Grio dans les réglages du système. Tu peux les y autoriser."); return false; }
  ecrireReglagesRappels({ ...r, actif: true, propose: true });
  annoncer(`Rappels activés : ${BUDGET_JOUR} par jour au plus.`);
  return true;
}

function Choix({ r, poser }: { r: R; poser: (r: R) => void }) {
  const o = r.options;
  const opt = (m: Partial<R["options"]>) => poser({ ...r, options: { ...o, ...m } });
  return (
    <div className="choix-rappels">
      <label className="interrupteur large"><input type="checkbox" checked={o.echeance} onChange={(e) => opt({ echeance: e.target.checked })} />
        La veille d'un rendu dont le travail n'est pas encore placé</label>
      <label className="interrupteur large"><input type="checkbox" checked={o.cours} onChange={(e) => opt({ cours: e.target.checked })} />
        15 min avant un cours : les questions de la dernière fois</label>
      <label className="interrupteur large"><input type="checkbox" checked={o.matin !== null} onChange={(e) => opt({ matin: e.target.checked ? "07:45" : null })} />
        Le matin, la journée en une ligne
        {o.matin !== null && <input type="time" className="heure" value={o.matin} onChange={(e) => opt({ matin: e.target.value || "07:45" })} aria-label="Heure du rappel du matin" />}</label>
      <label className="interrupteur large"><input type="checkbox" checked={r.masquer} onChange={(e) => poser({ ...r, masquer: e.target.checked })} />
        Toujours masquer le contenu (« {RAPPEL_MASQUE.titre} : {RAPPEL_MASQUE.corps.toLowerCase()} »)</label>
    </div>
  );
}

/** Proposée une seule fois, après la première tâche datée. */
export function PropositionRappels() {
  const { etat } = useEtat();
  const [r, setR] = useState(lireReglagesRappels);
  const datee = etat.taches.find((t) => t.echeance && t.etat !== "fait");
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => { if (dansApp() && datee && !r.propose && !r.actif) setOuvert(true); }, [!!datee]);
  const [, maj] = useState(0);
  useEffect(() => { const f = () => maj((n) => n + 1); window.addEventListener("grio:revue-ouverte", f); return () => window.removeEventListener("grio:revue-ouverte", f); }, []);
  if (!ouvert || !datee || revueOuverte) return null;
  const fermer = (rr: R) => { ecrireReglagesRappels({ ...rr, propose: true }); setOuvert(false); };
  return (
    <div className="voile">
      <div className="dialogue dialogue-rappels" role="dialog" aria-label="Rappels">
        <h2>Un petit rappel avant les rendus ?</h2>
        <div className="apercu-notif" aria-label="Exemple">
          <strong>{quandEcheance(datee.echeance!)} : {datee.titre}</strong>
          <span>{datee.dureeEstimee ? `${Math.round(datee.dureeEstimee / 60) || 1} h prévues, on les place ?` : "On lui trouve un moment ?"}</span>
        </div>
        <p className="t2">Jamais plus de {BUDGET_JOUR} par jour, rien pendant une séance de focus, rien entre 21 h et 7 h 30.</p>
        <Choix r={r} poser={setR} />
        {!mobile() && <p className="t3">{NOTE_ORDI}</p>}
        <div className="actions" style={{ justifyContent: "flex-end" }}>
          <button className="btn discret" onClick={() => fermer(r)}>Pas maintenant</button>
          <button className="btn principal" autoFocus onClick={() => void activer(r).then((ok) => { if (!ok) fermer(r); else setOuvert(false); })}>Activer les rappels</button>
        </div>
      </div>
    </div>
  );
}

const STATUT: Record<string, string> = { envoye: "Envoyé", programme: "Programmé", calme: "Retenu (heures calmes)", seance: "Retenu (séance)", budget: `Retenu (${BUDGET_JOUR} par jour)`, pendant_cours: "Retenu (pendant un cours)" };

export function ReglagesRappels() {
  const [r, setR] = useState(lireReglagesRappels);
  const poser = (n: R) => { setR(n); ecrireReglagesRappels(n); };
  const journal = lireJournalRappels().slice(-8).reverse();
  return (
    <div className="reglages-capture">
      <label className="interrupteur large">
        <input type="checkbox" checked={r.actif} onChange={(e) => { if (e.target.checked) void activer(r).then((ok) => ok && setR(lireReglagesRappels())); else poser({ ...r, actif: false }); }} />
        Rappels ({BUDGET_JOUR} par jour au plus)
      </label>
      {r.actif && <>
        <Choix r={r} poser={poser} />
        <div className="rangee-boutons">
          <span className="t3">Heures calmes de</span>
          <input type="time" className="heure" value={r.options.calmeDebut} onChange={(e) => poser({ ...r, options: { ...r.options, calmeDebut: e.target.value || "21:00" } })} aria-label="Début des heures calmes" />
          <span className="t3">à</span>
          <input type="time" className="heure" value={r.options.calmeFin} onChange={(e) => poser({ ...r, options: { ...r.options, calmeFin: e.target.value || "07:30" } })} aria-label="Fin des heures calmes" />
        </div>
      </>}
      {!mobile() && <p className="t3">{NOTE_ORDI}</p>}
      {journal.length > 0 && (
        <details className="journal-rappels"><summary className="t3">Derniers rappels</summary>
          {journal.map((e, i) => (
            <p key={i} className="t3">{new Date(e.quand).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })} · {e.titre} · {STATUT[e.statut]}</p>
          ))}
        </details>
      )}
    </div>
  );
}
