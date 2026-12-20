/**
 * Lecture du coffre par le serveur MCP : lecture seule, fermée par défaut.
 * - le dossier `notes/` doit être un vrai dossier du coffre (pas un lien) ;
 * - seuls les fichiers ordinaires `<id>.md` (id = [A-Za-z0-9-]{1,64}) sont lus, liens refusés ;
 * - tailles plafonnées ; en-tête YAML illisible = note traitée comme privée.
 */
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { join, relative, isAbsolute } from "node:path";
import { fichierVersNote, ID_FICHIER, type NoteCoffre } from "@grio/core";
import type { EtatCoffre } from "./vue.js";

const TAILLE_MAX_ETAT = 20 * 1024 * 1024;
const TAILLE_MAX_NOTE = 5 * 1024 * 1024;

export interface Coffre { etat: EtatCoffre & { ia?: unknown }; notes: NoteCoffre[] }

const dedans = (parent: string, enfant: string) => { const r = relative(parent, enfant); return !!r && !r.startsWith("..") && !isAbsolute(r); };

async function fichierSur(dossierReel: string, chemin: string, max: number): Promise<string | null> {
  const s = await lstat(chemin).catch(() => null);
  if (!s || !s.isFile() || s.isSymbolicLink() || s.size > max) return null;
  const reel = await realpath(chemin).catch(() => null);
  if (!reel || !dedans(dossierReel, reel)) return null;
  return readFile(reel, "utf8");
}

/** Relit le fichier d'une note : en-tête présent mais illisible = privée. */
export function lireNote(contenu: string, id: string): NoteCoffre {
  const n = fichierVersNote(contenu, id);
  const brut = contenu.replace(/\r\n/g, "\n");
  const enteteCasse = brut.startsWith("---") && !/^---\n[\s\S]*?\n---(\n|$)/.test(brut);
  return { ...n, id, ...(enteteCasse ? { privee: true } : {}) };
}

export async function lireCoffre(dossier: string): Promise<Coffre> {
  const racine = await realpath(dossier);
  const json = await fichierSur(racine, join(racine, "grio.json"), TAILLE_MAX_ETAT);
  if (json === null) throw new Error("grio.json introuvable ou illisible");
  const etat = JSON.parse(json) as Coffre["etat"];
  if (!etat || typeof etat !== "object") throw new Error("grio.json invalide");
  // Les liens d'emploi du temps sont des secrets : jamais lus par l'assistant (ADR 0013).
  delete (etat as Record<string, unknown>).abonnements;

  const dossierNotes = join(racine, "notes");
  const sn = await lstat(dossierNotes).catch(() => null);
  const notes: NoteCoffre[] = [];
  if (sn && sn.isDirectory() && !sn.isSymbolicLink()) {
    for (const f of await readdir(dossierNotes, { withFileTypes: true })) {
      if (!f.isFile() || !f.name.endsWith(".md")) continue;
      const id = f.name.slice(0, -3);
      if (!ID_FICHIER.test(id)) continue;
      const contenu = await fichierSur(racine, join(dossierNotes, f.name), TAILLE_MAX_NOTE);
      if (contenu !== null) notes.push(lireNote(contenu, id));
    }
  }
  return { etat, notes };
}
