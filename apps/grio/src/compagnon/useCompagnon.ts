/**
 * Côté fenêtre principale (J45, ADR 0042) : ouvre le compagnon si l'élève l'a choisi,
 * lui envoie une vue réduite (jamais le coffre) et applique ses actions, revalidées.
 * Rien dans la démo : le compagnon montre toujours les vraies données, ou rien.
 */
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { actionCompagnonValide, prochainCreneau, type VueCompagnon } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import { estBacASable } from "../demo/bacasable";
import { dateLocale, dateLocaleDe } from "../donnees/temps";
import { ouverte } from "../composants/TacheLigne";
import { focusPour } from "../composants/Focus";
import { plateforme } from "../voix/moteurs";

const CLE = "grio.compagnon";
export const compagnonPossible = () => dansApp() && (plateforme === "windows" || plateforme === "macos" || plateforme === "linux");
export const compagnonActif = () => localStorage.getItem(CLE) === "1";

export async function reglerCompagnon(actif: boolean) {
  localStorage.setItem(CLE, actif ? "1" : "0");
  window.dispatchEvent(new Event("grio:compagnon-reglage"));
  if (compagnonPossible()) await invoke("compagnon_regler", { actif });
}

export function useCompagnon() {
  const { etat, envoyer } = useEtat();
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));
  const possible = compagnonPossible() && !estBacASable();

  useEffect(() => {
    if (!possible) return;
    if (compagnonActif()) void invoke("compagnon_regler", { actif: true }).catch(() => {});
    const id = window.setInterval(() => setMinute(Math.floor(Date.now() / 60000)), 30000);
    return () => window.clearInterval(id);
  }, [possible]);

  const { vue, prochain } = useMemo(() => {
    const maintenant = minute * 60000;
    const aujourdhui = dateLocale();
    const p = prochainCreneau(etat.creneaux.filter((c) => dateLocaleDe(c.debut) === aujourdhui), maintenant);
    const espace = etat.espaces.find((e) => e.id === p?.espaceId);
    const dans7j = new Date(maintenant + 7 * 86400000).toISOString();
    const debutFocus = etat.focus ? Date.parse(etat.focus.debut) : Infinity;
    const v: VueCompagnon = {
      idees: (etat.parking ?? []).filter((i) => Date.parse(i.creeLe) >= debutFocus).length,
      aFaire: etat.taches.filter((t) => !t.parentId && ouverte(t) && (!t.echeance || t.echeance <= dans7j)).length,
      ...(p ? { prochain: { titre: p.titre, debut: p.debut, fin: p.fin, ...(p.tacheId ? { tacheId: p.tacheId } : {}), ...(p.espaceId ? { espaceId: p.espaceId } : {}), ...(espace?.couleur ? { couleur: espace.couleur } : {}) } } : {}),
      ...(etat.focus ? { focus: { titre: etat.focus.titre, debut: etat.focus.debut, minutes: etat.focus.minutes } } : {}),
    };
    return { vue: v, prochain: p };
  }, [etat.creneaux, etat.espaces, etat.taches, etat.parking, etat.focus, minute]);

  // La vue part à chaque changement (et à la demande du compagnon quand il s'ouvre).
  const json = JSON.stringify(vue);
  useEffect(() => { if (possible) void emitTo("compagnon", "grio://compagnon-vue", vue).catch(() => {}); }, [json, possible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!possible) return;
    const p = listen("grio://compagnon-action", (e) => {
      const a = actionCompagnonValide(e.payload);
      if (!a) return;
      if (a.type === "demander") void emitTo("compagnon", "grio://compagnon-vue", vue).catch(() => {});
      else if (a.type === "focus_terminer") { if (etat.focus) envoyer({ type: "focus_terminer", maintenant: new Date().toISOString() }); }
      else if (a.type === "focus_demarrer" && !etat.focus && prochain) {
        envoyer({ type: "focus_demarrer", focus: focusPour(prochain.titre, { ...(prochain.tacheId ? { tacheId: prochain.tacheId } : {}), ...(prochain.espaceId ? { espaceId: prochain.espaceId } : {}) }) });
      }
    });
    return () => { void p.then((f) => f()); };
  }, [possible, vue, prochain, etat.focus, envoyer]);
}
