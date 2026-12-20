/**
 * Où vivent les données.
 * - Dans l'app (Tauri) : le coffre local, `grio.json` + un fichier Markdown par note.
 * - Dans un navigateur (développement, démo) : localStorage.
 * L'interface ne voit qu'une seule API ; aucune donnée ne quitte l'appareil.
 */
import { estBacASable } from "../demo/bacasable";
import { invoke } from "@tauri-apps/api/core";
import { fichierVersNote, horlogeNeuve, noteVersFichier, noteVide, versionnerTout } from "@grio/core";
import type { Espace } from "@grio/core";
import type { Etat, NoteBrouillon } from "./types";

const CLE = "grio.etat.v1";

/** Dans l'app Tauri, et hors démo (le bac à sable prend toujours les replis en mémoire). */
export const dansApp = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && !estBacASable();

interface Coffre {
  chemin: string;
  etat: string | null;
  notes: { id: string; contenu: string }[];
}

/** Ajoute les champs apparus depuis la création des données (migration douce). */
export function normaliser(e: Etat): Etat {
  const n = { ...e, taches: e.taches ?? [], notes: e.notes ?? [], vues: e.vues ?? [], espaces: e.espaces.map(migrerEspace) };
  // Données créées avant le drapeau « demo » : reconnues à leurs espaces de démonstration.
  if (n.demo === undefined && n.espaces.length > 0 && n.espaces.every((x) => IDS_DEMO.has(x.id))) n.demo = true;
  // J11 : identité de l'appareil et versions de tout ce qui existait avant.
  const appareil = n.appareil ?? { id: crypto.randomUUID().replace(/-/g, "").slice(0, 12), horloge: horlogeNeuve("") };
  const v = versionnerTout(n, { ...appareil.horloge, appareil: appareil.id }, Date.now());
  Object.assign(n, v.etat, { appareil: { ...appareil, horloge: v.horloge } });
  return n;
}

/**
 * Avant J4 bis : genres d'activité (sport, écriture…) et unités non mesurables
 * (publications). Tout genre devient « activite » ; ces objectifs sont retirés. Les mots sont
 * mesurables depuis J38 (mots écrits pendant un focus) et sont gardés.
 */
function migrerEspace(e: Espace): Espace {
  const type = (e.type as string) === "matiere" ? "matiere" : "activite";
  const unite = e.objectif?.unite as string | undefined;
  if (e.objectif && unite !== "seances" && unite !== "minutes" && unite !== "mots") {
    const { objectif: _retire, ...reste } = e;
    return { ...reste, type };
  }
  return { ...e, type };
}

const IDS_DEMO = new Set(["cyber", "gl", "maths", "anglais", "reseaux", "basket", "ecriture", "travail"]);

/** Empreinte de chaque note déjà écrite : on n'écrit que ce qui a changé. */
const ecrites = new Map<string, string>();
let cheminCoffre = "";
export const dossierCoffre = () => cheminCoffre;

export async function charger(): Promise<Etat | null> {
  if (!dansApp()) {
    try {
      const brut = localStorage.getItem(CLE);
      const e = brut ? (JSON.parse(brut) as Etat) : null;
      return e?.version === 1 ? normaliser(e) : null;
    } catch {
      return null;
    }
  }
  const c = await invoke<Coffre>("charger_coffre");
  cheminCoffre = c.chemin;
  if (!c.etat) return null;
  const base = JSON.parse(c.etat) as Omit<Etat, "notes">;
  const notes: NoteBrouillon[] = c.notes.map((f) => {
    ecrites.set(f.id, f.contenu);
    // Fichier sans espace (ajouté à la main) : « À ranger », jamais un cours au hasard.
    return fichierVersNote(f.contenu, f.id);
  });
  notes.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));
  return normaliser({ ...base, notes } as Etat);
}

export async function enregistrer(e: Etat): Promise<void> {
  if (!dansApp()) {
    localStorage.setItem(CLE, JSON.stringify(e));
    return;
  }
  const { notes, ...reste } = e;
  await invoke("enregistrer_etat", { json: JSON.stringify(reste) });
  // Une note vide n'existe pas sur le disque (et disparaît si on l'a vidée).
  const pleines = notes.filter((n) => !noteVide(n));
  for (const n of pleines) {
    const contenu = noteVersFichier(n);
    if (ecrites.get(n.id) === contenu) continue;
    await invoke("enregistrer_note", { id: n.id, contenu });
    ecrites.set(n.id, contenu);
  }
  for (const id of [...ecrites.keys()]) {
    if (!pleines.some((n) => n.id === id)) {
      await invoke("supprimer_note", { id });
      ecrites.delete(id);
    }
  }
}
