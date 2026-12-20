/**
 * Capture depuis n'importe où (J19, ADR 0016) : décider ce que devient une ligne tapée,
 * et ranger les idées dans une seule note par jour (pas une note par idée).
 */
import type { SaisieAnalysee } from "./saisie.js";

export type GenreCapture = "idee" | "tache" | "creneau";

/** Tâche ou créneau seulement si une date ou une heure a été comprise ; sinon c'est une idée. */
export function genreCapture(a: SaisieAnalysee, forcerIdee = false): GenreCapture {
  if (forcerIdee) return "idee";
  if (a.genre === "creneau" && a.date && a.debut) return "creneau";
  if (a.genre === "tache" && a.echeance) return "tache";
  return "idee";
}

/** Titre de la note d'idées d'un jour : « Idées du 20 décembre ». */
export function titreIdees(date: string): string {
  const [a, m, j] = date.split("-").map(Number);
  const mois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][(m ?? 1) - 1];
  return `Idées du ${j} ${mois}${a && a !== new Date().getFullYear() ? ` ${a}` : ""}`;
}

/** Ajoute une idée datée en fin de note, en liste. Le texte de l'élève est gardé tel quel, sur une ligne. */
export function ajouterIdee(texte: string, idee: string, heure: string): string {
  const ligne = `- ${heure} · ${idee.replace(/\s*\n\s*/g, " ").trim()}`;
  const base = texte.replace(/\s+$/, "");
  return base ? `${base}\n${ligne}\n` : `${ligne}\n`;
}

/** Raccourci global accepté : 1 à 3 modificateurs + une touche simple (validé aussi côté natif). */
export function raccourciValide(r: string): boolean {
  const parties = r.split("+");
  const touche = parties.pop() ?? "";
  const mods = new Set(parties);
  if (mods.size !== parties.length || !mods.size || mods.size > 3) return false;
  if (![...mods].every((m) => ["Ctrl", "Alt", "Shift", "Super", "CmdOrCtrl"].includes(m))) return false;
  if (!(mods.has("Ctrl") || mods.has("Alt") || mods.has("Super") || mods.has("CmdOrCtrl"))) return false;
  return /^(Space|[A-Z]|[0-9]|F([1-9]|1[0-2]))$/.test(touche);
}

/** Revalidation côté fenêtre principale : une ligne, 2 000 caractères au plus, genre connu. */
export function captureValide(x: unknown): x is { texte: string; genre: "idee" | "tache" } {
  if (typeof x !== "object" || x === null) return false;
  const c = x as Record<string, unknown>;
  return typeof c.texte === "string" && !!c.texte.trim() && c.texte.length <= 2000 && !/[\n\r\0]/.test(c.texte)
    && (c.genre === "idee" || c.genre === "tache");
}

/** Raccourci proposé par défaut. AltGr vaut Ctrl+Alt sur les claviers AZERTY et BÉPO : on l'évite. */
export const RACCOURCI_DEFAUT = { mac: "Ctrl+Shift+Space", autres: "Alt+Shift+Space" } as const;

/** Libellé lisible : « Alt + Maj + Espace ». */
export function libelleRaccourci(r: string, mac = false): string {
  const noms: Record<string, string> = { Ctrl: mac ? "⌃" : "Ctrl", Alt: mac ? "⌥" : "Alt", Shift: mac ? "⇧" : "Maj", Super: mac ? "⌘" : "Win", CmdOrCtrl: mac ? "⌘" : "Ctrl", Space: "Espace" };
  return r.split("+").map((p) => noms[p] ?? p).join(mac ? "" : " + ");
}
