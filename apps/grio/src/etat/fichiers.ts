/**
 * Choisir où écrire / quoi lire, pour l'archive de transfert. Dans l'app : boîte de dialogue
 * du système (l'accès se limite au fichier choisi). Dans un navigateur : téléchargement / sélecteur.
 */
import { dansApp } from "./stockage";
import { estBacASable } from "../demo/bacasable";

/** Démo : aucun fichier n'est écrit (ni boîte de dialogue, ni téléchargement). */
function refuserEnDemo(): boolean {
  if (!estBacASable()) return false;
  window.dispatchEvent(new CustomEvent("grio:annonce", { detail: { texte: "Dans la démo, rien n'est enregistré ni exporté." } }));
  return true;
}

export async function enregistrerFichier(nom: string, contenu: string): Promise<boolean> {
  if (refuserEnDemo()) return false;
  if (dansApp()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    const chemin = await save({ defaultPath: nom, filters: [{ name: "Archive Grio", extensions: ["grio"] }] });
    if (!chemin) return false;
    await writeTextFile(chemin, contenu);
    return true;
  }
  const url = URL.createObjectURL(new Blob([contenu], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function ouvrirFichier(): Promise<string | null> {
  if (dansApp()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const chemin = await open({ multiple: false, directory: false, filters: [{ name: "Archive Grio", extensions: ["grio"] }] });
    return typeof chemin === "string" ? readTextFile(chemin) : null;
  }
  return new Promise((ok) => {
    const i = Object.assign(document.createElement("input"), { type: "file", accept: ".grio,application/json" });
    i.onchange = () => { const f = i.files?.[0]; if (!f) return ok(null); f.text().then(ok, () => ok(null)); };
    i.click();
  });
}

/** Écrire un export (texte ou octets) là où l'élève le choisit. */
export async function enregistrerExport(nom: string, contenu: string | Uint8Array, filtre: { name: string; extensions: string[] }): Promise<boolean> {
  if (refuserEnDemo()) return false;
  if (dansApp()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile, writeFile } = await import("@tauri-apps/plugin-fs");
    const chemin = await save({ defaultPath: nom, filters: [filtre] });
    if (!chemin) return false;
    if (typeof contenu === "string") await writeTextFile(chemin, contenu); else await writeFile(chemin, contenu);
    return true;
  }
  const type = typeof contenu === "string" ? "text/markdown" : nom.endsWith(".png") ? "image/png" : "application/zip";
  const url = URL.createObjectURL(new Blob([contenu as BlobPart], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
