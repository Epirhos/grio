/** Réglages › Capture rapide (J19, ordinateur) : raccourci, arrière-plan, astuce Linux. */
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { libelleRaccourci, raccourciValide } from "@grio/core";
import { dansApp } from "../etat/stockage";
import { ecrireReglagesCapture, estMac, lireReglagesCapture, type ReglagesCapture as R } from "./useCaptures";

const TOUCHE: Record<string, string> = { Space: "Space" };
function lireTouche(e: React.KeyboardEvent): string | null {
  const code = e.code;
  const t = TOUCHE[code] ?? (/^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : /^F([1-9]|1[0-2])$/.test(code) ? code : null);
  if (!t) return null;
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super"].filter(Boolean);
  return [...mods, t].join("+");
}

export function ReglagesCapture() {
  const [r, setR] = useState<R>(lireReglagesCapture);
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState("");
  const mac = estMac();
  const poser = (n: R) => { setR(n); ecrireReglagesCapture(n); };

  const definir = async (raccourci: string | null) => {
    setMessage("");
    try {
      if (dansApp()) await invoke("definir_raccourci_capture", { raccourci });
      poser({ ...r, raccourci });
    } catch (e) {
      setMessage(typeof e === "string" ? e : "Raccourci refusé.");
      if (dansApp()) await invoke("definir_raccourci_capture", { raccourci: r.raccourci }).catch(() => {});
    }
  };

  return (
    <div className="reglages-capture">
      <p className="t2">Note une idée ou une tâche sans quitter ce que tu fais, même quand Grio est en arrière-plan.</p>
      <div className="rangee-boutons">
        {ecoute ? (
          <button className="btn principal" autoFocus onBlur={() => setEcoute(false)}
            onKeyDown={(e) => {
              e.preventDefault();
              if (e.key === "Escape") { setEcoute(false); return; }
              const k = lireTouche(e);
              if (!k) return;
              if (!raccourciValide(k)) { setMessage("Ajoute Ctrl, Alt ou Win, avec Espace, une lettre, un chiffre ou F1–F12."); return; }
              setEcoute(false);
              void definir(k);
            }}>Appuie sur ton raccourci…</button>
        ) : (
          <>
            <span className="kbd grand">{r.raccourci ? libelleRaccourci(r.raccourci, mac) : "Désactivé"}</span>
            <button className="btn" onClick={() => { setMessage(""); setEcoute(true); }}>Changer</button>
            {r.raccourci && <button className="btn discret" onClick={() => void definir(null)}>Désactiver</button>}
          </>
        )}
      </div>
      {message && <p className="message-calme" role="status">{message}</p>}
      <label className="interrupteur large">
        <input type="checkbox" checked={!!r.arrierePlan} onChange={(e) => {
          poser({ ...r, arrierePlan: e.target.checked });
          if (dansApp()) void invoke("regler_arriere_plan", { actif: e.target.checked });
        }} />
        Garder Grio prêt quand je ferme sa fenêtre (icône près de l'horloge)
      </label>
      <p className="t3">Sous Linux avec Wayland, le raccourci global peut être bloqué : associe la commande « grio --capture » à un raccourci dans les réglages du système.</p>
    </div>
  );
}

/** Astuce discrète tant que l'élève n'a jamais capturé. */
export function AstuceCapture() {
  const r = lireReglagesCapture();
  if (!dansApp() || /android|iphone|ipad/i.test(navigator.userAgent) || r.aCapture || !r.raccourci) return null;
  return <p className="t3 astuce-capture">Astuce : {libelleRaccourci(r.raccourci, estMac())} note une idée depuis n'importe où, même quand Grio est caché.</p>;
}
