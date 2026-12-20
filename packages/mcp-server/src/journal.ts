/**
 * Journal d'accès de l'assistant : `acces-ia.jsonl` dans le coffre, en ajout seul,
 * purgé après 30 jours. Si le journal ne peut pas être écrit, l'appel est refusé.
 */
import { appendFile, lstat, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const FICHIER_JOURNAL = "acces-ia.jsonl";
export const DUREE_JOURNAL_JOURS = 30;

export interface EntreeAcces {
  date: string;
  outil: string;
  parametres: Record<string, unknown>;
  /** « lu », « refuse » ou « erreur ». */
  resultat: "lu" | "refuse" | "erreur";
  elements: number;
  ids: string[];
  /** Version du serveur : Grio sait ainsi que l'extension est branchée, et laquelle (J16). */
  serveur?: string;
  /** Tokens estimés de la réponse envoyée (J39) : l'élève voit ce que coûte chaque lecture. */
  tokens?: number;
}

async function cheminSur(dossier: string): Promise<string> {
  const chemin = join(dossier, FICHIER_JOURNAL);
  const s = await lstat(chemin).catch(() => null);
  if (s && (!s.isFile() || s.isSymbolicLink())) throw new Error("journal d'accès invalide");
  return chemin;
}

export async function journaliser(dossier: string, e: EntreeAcces): Promise<void> {
  await appendFile(await cheminSur(dossier), JSON.stringify(e) + "\n", "utf8");
}

/** Retire les entrées de plus de 30 jours (écriture atomique). */
export async function purger(dossier: string, maintenant = new Date()): Promise<number> {
  const chemin = await cheminSur(dossier);
  const brut = await readFile(chemin, "utf8").catch(() => "");
  if (!brut) return 0;
  const limite = new Date(maintenant.getTime() - DUREE_JOURNAL_JOURS * 86_400_000).toISOString();
  const lignes = brut.split("\n").filter(Boolean);
  const gardees = lignes.filter((l) => { try { return (JSON.parse(l) as EntreeAcces).date >= limite; } catch { return false; } });
  if (gardees.length === lignes.length) return 0;
  const tmp = chemin + ".tmp";
  await writeFile(tmp, gardees.map((l) => l + "\n").join(""), "utf8");
  await rename(tmp, chemin);
  return lignes.length - gardees.length;
}
