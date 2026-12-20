/**
 * Mode focus avec parking des idées (J12, X2). Le temps se calcule depuis l'heure de début
 * enregistrée : il reste juste après une mise en arrière-plan (Android) ou un redémarrage.
 * Aucun blocage, aucun reproche : arrêter avant la fin compte le temps passé.
 */
import { LigneSiAlors } from "./SiAlors";
import { enMots } from "@grio/core";
import { motsDuFocus } from "../ecriture/ecriture";
import { useEffect, useRef, useState } from "react";
import { useEtat, nouvelId } from "../etat/magasin";
import type { SessionFocus } from "../etat/types";
import { BoutonMicro, insererDansChamp } from "../voix/BoutonMicro";
import { compagnonActif, compagnonPossible, reglerCompagnon } from "../compagnon/useCompagnon";

const DUREES = [25, 50, 90];

/** Démarrer un focus depuis n'importe où (tâche, créneau, Aujourd'hui). */
export const focusPour = (titre: string, extra: Partial<Pick<SessionFocus, "tacheId" | "espaceId">> = {}): SessionFocus =>
  ({ debut: new Date().toISOString(), minutes: 25, titre, ...extra });

function Arc({ part }: { part: number }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg className="arc-focus" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r={r} className="fond" />
      <circle cx="60" cy="60" r={r} className="plein" strokeDasharray={c} strokeDashoffset={c * (1 - part)} transform="rotate(-90 60 60)" />
    </svg>
  );
}

export function Focus() {
  const { etat, envoyer } = useEtat();
  const f = etat.focus;
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [idee, setIdee] = useState<string | null>(null);
  const [fin, setFin] = useState<number | null>(null);
  const [reprise, setReprise] = useState("");
  const [vu, setVu] = useState(0);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tic = () => setMaintenant(Date.now());
    const id = window.setInterval(tic, 15_000);
    document.addEventListener("visibilitychange", tic);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tic); };
  }, []);

  // Touche « i » (hors champ de saisie) : noter une idée. Pas de raccourci à modificateurs :
  // aucun conflit avec les méthodes de saisie (IME) ni avec le système.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target;
      if (!(cible instanceof Element) || cible.closest("input, textarea, [contenteditable=true]") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "i" && fin === null) { e.preventDefault(); setIdee(""); }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fin]);
  useEffect(() => { if (idee === "") champ.current?.focus(); }, [idee]);

  if (!f) return null;
  const debut = Date.parse(f.debut);
  const ecoule = Math.max(0, maintenant - debut);
  const total = f.minutes * 60_000;
  const termine = fin !== null || ecoule >= total;
  const minutesPassees = Math.min(f.minutes, ((fin ?? Math.min(maintenant, debut + total)) - debut) / 60_000);
  const reste = Math.max(0, Math.ceil((total - ecoule) / 60_000));
  const idees = (etat.parking ?? []).filter((i) => Date.parse(i.creeLe) >= debut);

  const parquer = () => {
    const texte = (idee ?? "").trim();
    if (texte) envoyer({ type: "parquer", idee: { id: nouvelId(), texte, creeLe: new Date().toISOString(), pendant: f.titre } });
    setIdee(null);
    if (texte) setVu((v) => v + 1);
  };
  const conclure = () => {
    envoyer({ type: "focus_terminer", maintenant: new Date(fin ?? Math.min(Date.now(), debut + total)).toISOString() });
    if (reprise.trim()) envoyer({ type: "reprise", texte: reprise.trim() });
    setFin(null); setReprise("");
  };

  if (termine) {
    const m = Math.max(0, Math.round(minutesPassees));
    return (
      <div className="focus" role="dialog" aria-modal="true" aria-label="Bloc terminé">
        <div className="focus-centre">
          <span className="etiquette">{ecoule >= total ? "Bloc terminé" : "Bloc arrêté"}</span>
          <h1>{m} min sur « {f.titre} »</h1>
          {f.tacheId && <p className="sous-titre">Ajoutées au temps passé sur la tâche.</p>}
          {(() => {
            const ecrit = motsDuFocus(etat);
            if (!ecrit) return null;
            const nom = etat.espaces.find((x) => x.id === ecrit.espaceId)?.nom ?? "";
            // Zéro mot ajouté : une relecture, pas un échec.
            return <p className="sous-titre mots-focus">{ecrit.mots ? `${enMots(ecrit.mots)} dans ${nom}` : "Séance de relecture"}</p>;
          })()}
          {idees.length > 0 && (
            <div className="bloc">
              <span className="etiquette">Mises de côté pendant le bloc · {idees.length}</span>
              <div className="lignes">{idees.map((i) => <div key={i.id} className="ligne">{i.texte}</div>)}</div>
              <p className="t3">Tu les retrouves dans Aujourd'hui.</p>
            </div>
          )}
          <div className="champ bloc">
            <label className="etiquette" htmlFor="reprise-focus">Où tu en es ? Une phrase pour reprendre plus vite</label>
            <textarea id="reprise-focus" rows={2} value={reprise} onChange={(e) => setReprise(e.target.value)} placeholder="Ex. Schéma fait. Prochaine étape : la limite « homme du milieu »." />
          </div>
          <div className="actions"><button className="btn principal" onClick={conclure}>Terminer</button></div>
        </div>
      </div>
    );
  }

  return (
    <div className="focus" role="dialog" aria-modal="true" aria-label={`Focus : ${f.titre}`}>
      <div className="focus-centre">
        <span className="etiquette">Focus</span>
        <h1>{f.titre}</h1>
        {ecoule < 120_000 && <LigneSiAlors texte={f.tacheId ? etat.taches.find((x) => x.id === f.tacheId)?.siAlors : undefined} />}
        <div className="minuteur" role="timer" aria-label={`Il reste environ ${reste} minute${reste > 1 ? "s" : ""}`}>
          <Arc part={ecoule / total} />
          <span className="reste">{reste} min</span>
        </div>
        {ecoule < 120_000 && (
          <div className="puces" role="group" aria-label="Durée du bloc">
            {DUREES.map((d) => <button key={d} className="puce" aria-pressed={f.minutes === d} onClick={() => envoyer({ type: "focus_demarrer", focus: { ...f, minutes: d } })}>{d} min</button>)}
          </div>
        )}
        {idee === null ? (
          <button className="btn idee" onClick={() => setIdee("")}>Une idée ? Mets-la de côté <span className="kbd">i</span></button>
        ) : (
          <form className="champ-idee" onSubmit={(e) => { e.preventDefault(); parquer(); }}>
            <input ref={champ} value={idee} onChange={(e) => setIdee(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setIdee(null); }}
              placeholder="Une ligne, puis Entrée. Tu y reviendras après." aria-label="Idée à mettre de côté" />
            <BoutonMicro ancre="haut" champ={() => champ.current} avant={() => (idee ?? "").slice(0, champ.current?.selectionStart ?? (idee ?? "").length)}
              inserer={(t) => insererDansChamp(champ.current, idee ?? "", t, setIdee)} />
          </form>
        )}
        <p className="t3" aria-live="polite">{vu > 0 ? `${idees.length} idée${idees.length > 1 ? "s" : ""} de côté. Reviens à ton travail.` : "Une seule chose à la fois. Grio garde le reste."}</p>
        <PropositionCompagnon />
        <div className="actions"><button className="btn discret" onClick={() => setFin(Date.now())}>Arrêter le bloc</button></div>
      </div>
    </div>
  );
}

/** Une seule fois, sur ordinateur : garder le minuteur visible en travaillant dans une autre fenêtre (J45). */
function PropositionCompagnon() {
  const [voir, setVoir] = useState(() => compagnonPossible() && !compagnonActif() && localStorage.getItem("grio.compagnonPropose") !== "1");
  if (!voir) return null;
  const repondre = (oui: boolean) => { localStorage.setItem("grio.compagnonPropose", "1"); setVoir(false); if (oui) void reglerCompagnon(true).catch(() => {}); };
  return (
    <div className="proposition-compagnon">
      <span>Tu travailles dans une autre fenêtre ? Le compagnon garde ce minuteur et une capture toujours visibles.</span>
      <span className="ligne-boutons">
        <button className="btn discret" onClick={() => repondre(false)}>Non merci</button>
        <button className="btn" onClick={() => repondre(true)}>Afficher le compagnon</button>
      </span>
    </div>
  );
}
