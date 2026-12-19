/**
 * Format du coffre local : chaque note est un fichier Markdown lisible par
 * n'importe quel éditeur (Obsidian, VS Code, Bloc-notes), avec un en-tête YAML minimal.
 *
 *   ---
 *   id: 3f2a…
 *   titre: "Chiffrement asymétrique"
 *   espace: cyber
 *   modifie: 2026-12-19T10:00:00.000Z
 *   ---
 *   RSA chiffre avec la clé publique du destinataire.
 *
 * Le reste (espaces, créneaux, tâches, vues) vit dans `grio.json`.
 */
import type { Id, IsoDateTime } from "./model.js";

export interface NoteCoffre {
  id: Id;
  titre: string;
  espaceId: Id;
  /** Contenu Markdown, sans l'en-tête. */
  texte: string;
  modifieLe: IsoDateTime;
}

/** Identifiant sûr pour un nom de fichier : lettres, chiffres, tiret, 1 à 64 caractères. */
export const ID_FICHIER = /^[A-Za-z0-9-]{1,64}$/;

/** Les valeurs sont écrites en JSON (chaînes échappées) : un titre ne peut pas casser l'en-tête. */
export function noteVersFichier(n: NoteCoffre): string {
  if (!ID_FICHIER.test(n.id)) throw new Error(`Identifiant de note invalide : ${n.id}`);
  return [
    "---",
    `id: ${n.id}`,
    `titre: ${JSON.stringify(n.titre)}`,
    `espace: ${JSON.stringify(n.espaceId)}`,
    `modifie: ${n.modifieLe}`,
    "---",
    n.texte,
  ].join("\n");
}

/**
 * Relit un fichier de note. Tolérant : un fichier sans en-tête (créé à la main
 * dans le dossier) devient une note dont le titre est la première ligne.
 */
export function fichierVersNote(contenu: string, idParDefaut: Id, espaceParDefaut: Id): NoteCoffre {
  const texteNormalise = contenu.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texteNormalise);
  if (!m) {
    const premiere = texteNormalise.split("\n").find((l) => l.trim()) ?? "";
    return { id: idParDefaut, titre: premiere.replace(/^#+\s*/, "").slice(0, 120), espaceId: espaceParDefaut, texte: texteNormalise, modifieLe: new Date(0).toISOString() };
  }
  const champs = new Map<string, string>();
  for (const ligne of (m[1] ?? "").split("\n")) {
    const i = ligne.indexOf(":");
    if (i > 0) champs.set(ligne.slice(0, i).trim(), ligne.slice(i + 1).trim());
  }
  const lire = (cle: string) => {
    const v = champs.get(cle);
    if (v === undefined) return undefined;
    if (v.startsWith('"')) {
      try {
        return String(JSON.parse(v));
      } catch {
        return v.slice(1, -1);
      }
    }
    return v;
  };
  const id = lire("id");
  return {
    id: id && ID_FICHIER.test(id) ? id : idParDefaut,
    titre: lire("titre") ?? "",
    espaceId: lire("espace") ?? espaceParDefaut,
    texte: m[2] ?? "",
    modifieLe: lire("modifie") ?? new Date(0).toISOString(),
  };
}

/**
 * Les lignes qui commencent par « ? » deviennent des questions de révision.
 * Tolère l'échappement Markdown (« \? »).
 */
export function questionsDe(texte: string): string[] {
  return texte
    .split("\n")
    .map((l) => l.trim())
    .map((l) => l.replace(/^\\\?/, "?"))
    .filter((l) => l.startsWith("?"))
    .map((l) => l.replace(/^\?\s*/, ""))
    .filter(Boolean);
}
