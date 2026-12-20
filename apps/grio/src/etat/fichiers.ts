/**
 * Choisir où écrire / quoi lire, pour l'archive de transfert. Dans l'app : boîte de dialogue
 * du système (l'accès se limite au fichier choisi). Dans un navigateur : téléchargement / sélecteur.
 */
import { dansApp } from "./stockage";

export async function enregistrerFichier(nom: string, contenu: string): Promise<boolean> {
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
