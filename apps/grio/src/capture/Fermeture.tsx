/**
 * Fermer la fenêtre (J19) : par défaut, Grio se ferme vraiment. Après une première capture,
 * une seule question : « Garder Grio prêt pour capturer ? » (réponse mémorisée, modifiable dans Réglages).
 */
import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { dansApp } from "../etat/stockage";
import { ecrireReglagesCapture, lireReglagesCapture } from "./useCaptures";

export function useFermeture(): ReactNode {
  const [question, setQuestion] = useState(false);
  useEffect(() => {
    if (!dansApp() || /android|iphone|ipad/i.test(navigator.userAgent)) return;
    const p = getCurrentWindow().onCloseRequested((ev) => {
      const r = lireReglagesCapture();
      if (r.arrierePlan) { ev.preventDefault(); void invoke("fermer_principale"); return; }
      if (r.aCapture && r.arrierePlan === undefined && r.raccourci) { ev.preventDefault(); setQuestion(true); }
    });
    return () => { void p.then((f) => f()); };
  }, []);
  if (!question) return null;
  const repondre = async (oui: boolean) => {
    ecrireReglagesCapture({ ...lireReglagesCapture(), arrierePlan: oui });
    await invoke("regler_arriere_plan", { actif: oui }).catch(() => {});
    setQuestion(false);
    await invoke("fermer_principale");
  };
  return (
    <div className="voile">
      <div className="dialogue" role="alertdialog" aria-label="Garder Grio prêt pour capturer ?">
        <h2>Garder Grio prêt pour capturer ?</h2>
        <p className="t2">Grio restera ouvert discrètement (icône près de l'horloge) pour que ton raccourci de capture marche toujours. Il ne fait rien d'autre et se quitte depuis cette icône.</p>
        <p className="t3">Tu pourras changer d'avis dans Réglages › Capture rapide.</p>
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button className="btn discret" onClick={() => void repondre(false)}>Non, quitter Grio</button>
          <button className="btn principal" autoFocus onClick={() => void repondre(true)}>Oui, garder prêt</button>
        </div>
      </div>
    </div>
  );
}
