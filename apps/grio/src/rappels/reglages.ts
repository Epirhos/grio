/** Réglages des rappels (J21) : propres à l'appareil (la permission système l'est aussi). */
import { OPTIONS_RAPPELS_DEFAUT, type OptionsRappels } from "@grio/core";

export interface ReglagesRappels {
  actif: boolean;
  options: OptionsRappels;
  /** « Toujours masquer » : texte générique partout (désactivé par défaut). */
  masquer: boolean;
  /** La proposition a déjà été faite une fois. */
  propose?: boolean;
}

export interface EntreeJournalRappel { quand: number; titre: string; statut: "envoye" | "programme" | "calme" | "seance" | "budget" | "pendant_cours" }

const CLE = "grio.rappels";
const CLE_JOURNAL = "grio.rappels.journal";

export function lireReglagesRappels(): ReglagesRappels {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? "null") as Partial<ReglagesRappels> | null;
    if (r) return { actif: !!r.actif, masquer: !!r.masquer, options: { ...OPTIONS_RAPPELS_DEFAUT, ...r.options }, ...(r.propose ? { propose: true } : {}) };
  } catch { /* défaut */ }
  return { actif: false, masquer: false, options: { ...OPTIONS_RAPPELS_DEFAUT } };
}
export function ecrireReglagesRappels(r: ReglagesRappels) {
  localStorage.setItem(CLE, JSON.stringify(r));
  window.dispatchEvent(new Event("grio:rappels"));
}

export function lireJournalRappels(): EntreeJournalRappel[] {
  try { return (JSON.parse(localStorage.getItem(CLE_JOURNAL) ?? "[]") as EntreeJournalRappel[]).slice(-30); } catch { return []; }
}
/** Ajoute sans doublon (même titre, même minute, même statut). */
export function noterJournal(e: EntreeJournalRappel[]) {
  const j = lireJournalRappels();
  for (const x of e) if (!j.some((y) => y.titre === x.titre && Math.abs(y.quand - x.quand) < 60_000 && y.statut === x.statut)) j.push(x);
  localStorage.setItem(CLE_JOURNAL, JSON.stringify(j.sort((a, b) => a.quand - b.quand).slice(-30)));
}
