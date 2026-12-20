/**
 * Sites en pause pendant un focus (S4, J33, ADR 0030). Liste personnelle, vide par défaut, seulement dans Sources.
 * La liste vit sur l'appareil ; Rust la reçoit au début du focus, l'oublie à la fin. Contourner : un clic, rien n'est gardé.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Plus, X } from "lucide-react";
import { domaineDe, listePause, PAUSE_MAX, SUGGESTIONS_PAUSE } from "@grio/core";
import { useEtat } from "../etat/magasin";

const CLE = "grio.pauses";
const EVT = "grio:pauses";

export function lirePauses(): string[] {
  try { const v = JSON.parse(localStorage.getItem(CLE) ?? "[]"); return Array.isArray(v) ? listePause(v.filter((x) => typeof x === "string")) : []; } catch { return []; }
}
function ecrirePauses(l: string[]) { localStorage.setItem(CLE, JSON.stringify(listePause(l))); window.dispatchEvent(new Event(EVT)); }

/** Transmet la liste à Rust quand un focus commence, change ou s'arrête (l'arrêt lève tout). */
export function useSyncPauses() {
  const { etat } = useEtat();
  const f = etat.focus;
  const [liste, setListe] = useState(lirePauses);
  useEffect(() => { const maj = () => setListe(lirePauses()); window.addEventListener(EVT, maj); return () => window.removeEventListener(EVT, maj); }, []);
  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    const reste = f ? Math.ceil((Date.parse(f.debut) + f.minutes * 60000 - Date.now()) / 60000) : 0;
    void invoke("sources_pause", { domaines: reste > 0 ? liste : [], minutes: Math.max(0, reste) }).catch(() => {});
  }, [f?.debut, f?.minutes, liste]);
}

export function ReglagesPauses() {
  const [liste, setListe] = useState(lirePauses);
  const [saisie, setSaisie] = useState("");
  const maj = (l: string[]) => { ecrirePauses(l); setListe(lirePauses()); };
  const ajouter = (s: string) => { const d = domaineDe(s); if (d && !liste.includes(d)) maj([...liste, d]); setSaisie(""); };
  const proposees = SUGGESTIONS_PAUSE.filter((d) => !liste.includes(d));
  return (
    <div className="reglages-pauses">
      <p className="t2">Pendant un focus, ces sites sont en pause <strong>seulement dans Sources de Grio</strong> : ton navigateur et tes autres applis ne changent pas. Tu peux toujours les ouvrir quand même.</p>
      {liste.length > 0 && (
        <div className="puces" aria-label="Sites en pause pendant un focus">
          {liste.map((d) => <span key={d} className="puce active">{d}<button className="btn icone discret" title={`Retirer ${d}`} aria-label={`Retirer ${d}`} onClick={() => maj(liste.filter((x) => x !== d))}><X className="ico" /></button></span>)}
        </div>
      )}
      {liste.length < PAUSE_MAX && <>
        <form className="ajout-site" onSubmit={(e) => { e.preventDefault(); ajouter(saisie); }}>
          <input value={saisie} placeholder="Ajouter un site (ex. youtube.com)" aria-label="Ajouter un site à mettre en pause" onChange={(e) => setSaisie(e.target.value)} />
          <button className="btn petit" disabled={!domaineDe(saisie)}>Ajouter</button>
        </form>
        {proposees.length > 0 && (
          <div className="puces" aria-label="Suggestions">
            {proposees.map((d) => <button key={d} className="puce" onClick={() => ajouter(d)}><Plus className="ico" />{d}</button>)}
          </div>
        )}
      </>}
    </div>
  );
}
