/**
 * Programme les rappels (J21, ADR 0018). Tout est recalculé à chaque changement (debounce 2 s),
 * toutes les 15 min, au lancement et au début / à la fin d'une séance de focus.
 * - Android : notifications programmées par le système (fenêtre approximative, survivent à l'appli fermée).
 * - Ordinateur : minuteries de Grio, tant qu'il tourne (fenêtre ou zone de notification).
 */
import { useEffect, useRef, useState } from "react";
import { cancel, isPermissionGranted, onAction, pending, Schedule, sendNotification, Visibility, createChannel, Importance } from "@tauri-apps/plugin-notification";
import { planifierRappels, RAPPEL_MASQUE, type Rappel } from "@grio/core";
import { cartesDeNote } from "../etat/memoire";
import { useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import { dateLocale, isoLocal } from "../donnees/temps";
import { lireReglagesRappels, noterJournal } from "./reglages";

const mobile = () => /android|iphone|ipad/i.test(navigator.userAgent);
const CANAL = "rappels";

const local = (ms: number) => { const d = new Date(ms); return { date: dateLocale(d), heure: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` }; };
const instant = (date: string, heure: string) => Date.parse(isoLocal(date, heure));

export function useRappels() {
  const { etat } = useEtat();
  const [version, setVersion] = useState(0);
  const minuteries = useRef(new Map<number, number>());
  const signature = useRef("");

  useEffect(() => {
    const maj = () => setVersion((v) => v + 1);
    window.addEventListener("grio:rappels", maj);
    const t = window.setInterval(maj, 15 * 60_000);
    return () => { window.removeEventListener("grio:rappels", maj); window.clearInterval(t); };
  }, []);

  // Clic sur une notification (Android) : seul l'identifiant de tâche voyage ; vérifié avant d'agir.
  useEffect(() => {
    if (!dansApp() || !mobile()) return;
    void createChannel({ id: CANAL, name: "Rappels", description: "2 par jour au plus", importance: Importance.Default, visibility: Visibility.Private }).catch(() => {});
    const p = onAction((ev) => {
      const id = (ev.notification as { extra?: { tacheId?: unknown } }).extra?.tacheId;
      if (typeof id === "string" && /^[\w-]{1,64}$/.test(id)) {
        history.pushState({ route: { nom: "planning" } }, "");
        window.dispatchEvent(new PopStateEvent("popstate", { state: { route: { nom: "planning" } } }));
      }
    }).catch(() => null);
    return () => { void p.then((l) => l?.unregister()); };
  }, []);

  useEffect(() => {
    if (!dansApp()) return;
    const r = lireReglagesRappels();
    const minuterie = window.setTimeout(() => void appliquer(), 2000);
    async function appliquer() {
      const vider = async () => {
        for (const t of minuteries.current.values()) window.clearTimeout(t);
        minuteries.current.clear();
        if (mobile()) { const p = await pending().catch(() => []); if (p.length) await cancel(p.map((x) => x.id)).catch(() => {}); }
        signature.current = "";
      };
      if (!r.actif || !(await isPermissionGranted().catch(() => false))) { await vider(); return; }

      const notesParCours = new Map<string, Array<{ modifie: number; n: number }>>();
      for (const n of etat.notes) {
        if (!n.espaceId) continue;
        const k = cartesDeNote(n).length;
        if (k) notesParCours.set(n.espaceId, [...(notesParCours.get(n.espaceId) ?? []), { modifie: Date.parse(n.modifieLe), n: k }]);
      }
      const seances = etat.focus ? [{ debut: Date.parse(etat.focus.debut), fin: Date.parse(etat.focus.debut) + etat.focus.minutes * 60_000 }] : [];
      const { rappels, ecartes } = planifierRappels({
        maintenant: Date.now(), instant, local, taches: etat.taches, creneaux: etat.creneaux, espaces: etat.espaces, seances, options: r.options,
        questionsAvant: (espaceId, avant) => (notesParCours.get(espaceId) ?? []).filter((x) => x.modifie < avant).sort((a, b) => b.modifie - a.modifie)[0]?.n ?? 0,
      });
      noterJournal(ecartes.map((e) => ({ quand: e.quand, titre: e.titre, statut: e.raison })));

      const sig = JSON.stringify([r.masquer, rappels.map((x) => [x.id, x.quand, x.titre, x.corps])]);
      if (sig === signature.current) return;
      await vider();
      signature.current = sig;
      const texte = (x: Rappel) => (r.masquer ? RAPPEL_MASQUE : { titre: x.titre, corps: x.corps });

      if (mobile()) {
        for (const x of rappels) {
          const t = texte(x);
          sendNotification({
            id: x.id, title: t.titre, body: t.corps, channelId: CANAL, visibility: Visibility.Private, autoCancel: true,
            schedule: Schedule.at(new Date(x.quand), false, true), ...(x.tacheId ? { extra: { tacheId: x.tacheId } } : {}),
          });
        }
        noterJournal(rappels.map((x) => ({ quand: x.quand, titre: x.titre, statut: "programme" })));
      } else {
        for (const x of rappels) {
          minuteries.current.set(x.id, window.setTimeout(() => {
            const t = texte(x);
            sendNotification({ title: t.titre, body: t.corps });
            noterJournal([{ quand: x.quand, titre: x.titre, statut: "envoye" }]);
          }, Math.max(0, x.quand - Date.now())));
        }
      }
    }
    return () => window.clearTimeout(minuterie);
  }, [etat.taches, etat.creneaux, etat.notes, etat.focus, etat.espaces, version]);
}
