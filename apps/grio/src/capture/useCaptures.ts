/**
 * Fenêtre principale (J19) : lit la file de capture au lancement et à chaque capture,
 * revalide chaque ligne, crée la tâche ou ajoute l'idée à la note « Idées du jour ».
 */
import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ajouterIdee, analyserSaisie, captureValide, titreIdees } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import { dateLocale, heureCourte, isoLocal } from "../donnees/temps";
import { annoncer } from "../composants/Annonce";

export const CLE_CAPTURE = "grio.capture";
export interface ReglagesCapture { raccourci: string | null; arrierePlan?: boolean; aCapture?: boolean }
export const estMac = () => /Mac/i.test(navigator.platform || navigator.userAgent);

export function lireReglagesCapture(): ReglagesCapture {
  try { const r = JSON.parse(localStorage.getItem(CLE_CAPTURE) ?? "null") as ReglagesCapture | null; if (r) return r; } catch { /* défaut */ }
  return { raccourci: estMac() ? "Ctrl+Shift+Space" : "Alt+Shift+Space" };
}
export const ecrireReglagesCapture = (r: ReglagesCapture) => localStorage.setItem(CLE_CAPTURE, JSON.stringify(r));

export function useCaptures() {
  const { etat, envoyer } = useEtat();
  const courant = useRef(etat);
  courant.current = etat;

  useEffect(() => {
    if (!dansApp() || !("__TAURI_INTERNALS__" in window)) return;
    const r = lireReglagesCapture();
    void invoke("definir_raccourci_capture", { raccourci: r.raccourci }).catch(() => {});
    if (r.arrierePlan) void invoke("regler_arriere_plan", { actif: true }).catch(() => {});

    const traiter = async () => {
      let liste: unknown[] = [];
      try { liste = await invoke<unknown[]>("captures_en_attente"); } catch { return; }
      // Note d'idées suivie dans la boucle : l'état React ne bouge qu'au rendu suivant.
      let idees: { id: string; titre: string; texte: string } | undefined;
      for (const c of liste) {
        if (!captureValide(c)) continue;
        const e = courant.current;
        const aujourdhui = dateLocale();
        const a = analyserSaisie(c.texte, { aujourdhui, heureActuelle: heureCourte(new Date().toISOString()), espaces: e.espaces });
        if (c.genre === "tache") {
          envoyer({ type: "creer_tache", tache: {
            id: nouvelId(), titre: a.titre || c.texte, etat: "a_faire", dependances: [], notionIds: [], assignees: [],
            ...(a.espaceId ? { espaceId: a.espaceId } : {}),
            ...(a.echeance ? { echeance: isoLocal(a.echeance.date, a.echeance.heure) } : {}),
            ...(a.dureeMinutes ? { dureeEstimee: a.dureeMinutes } : {}),
          } });
          annoncer("Tâche capturée.");
        } else {
          const titre = titreIdees(aujourdhui);
          const note = idees?.titre === titre ? idees : e.notes.find((n) => !n.espaceId && n.titre === titre);
          const heure = new Date().toTimeString().slice(0, 5);
          const maintenant = new Date().toISOString();
          if (note) {
            idees = { id: note.id, titre, texte: ajouterIdee(note.texte, c.texte, heure) };
            envoyer({ type: "maj_note", id: note.id, texte: idees.texte });
          } else {
            idees = { id: nouvelId(), titre, texte: ajouterIdee(`# ${titre}\n`, c.texte, heure) };
            envoyer({ type: "creer_note", note: { ...idees, modifieLe: maintenant, creeLe: maintenant } });
          }
          annoncer(`Idée ajoutée à « ${titre} ».`);
        }
        const rc = lireReglagesCapture();
        if (!rc.aCapture) ecrireReglagesCapture({ ...rc, aCapture: true });
      }
    };
    void traiter();
    const p = listen("grio://capture", () => { void traiter(); });
    return () => { void p.then((f) => f()); };
  }, [envoyer]);
}
