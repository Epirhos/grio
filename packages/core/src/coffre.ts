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
import { sansEncre } from "./encre.js";

export interface NoteCoffre {
  id: Id;
  titre: string;
  /** Absent = note « À ranger ». */
  espaceId?: Id;
  /** Contenu Markdown, sans l'en-tête. */
  texte: string;
  modifieLe: IsoDateTime;
  /** Date de création, conservée même si la note change de cours. */
  creeLe?: IsoDateTime;
  /** Créneau pendant lequel la note a été prise : garde le contexte (quand, quel cours). */
  creneauId?: Id;
  /** Note privée : jamais transmise à un assistant IA (ADR 0008). */
  privee?: boolean;
  /** Page web gardée hors ligne (J32) : son adresse d'origine, http(s) seulement. Contenu tiers. */
  sourceWeb?: string;
  /** Version (horloge logique) et dernière version commune, pour le transfert entre appareils (ADR 0009). */
  hlc?: string;
  sync?: string;
}

/** Adresse web acceptée (http, https, sans identifiants). */
export function adresseWebValide(s: string): boolean {
  try { const u = new URL(s); return (u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password && s.length <= 2048; } catch { return false; }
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
    ...(n.espaceId ? [`espace: ${JSON.stringify(n.espaceId)}`] : []),
    `modifie: ${n.modifieLe}`,
    ...(n.creeLe ? [`cree: ${n.creeLe}`] : []),
    ...(n.creneauId ? [`creneau: ${JSON.stringify(n.creneauId)}`] : []),
    ...(n.privee ? ["privee: true"] : []),
    ...(n.sourceWeb && adresseWebValide(n.sourceWeb) ? [`source: ${JSON.stringify(n.sourceWeb)}`] : []),
    ...(n.hlc ? [`version: ${n.hlc}`] : []),
    ...(n.sync ? [`commune: ${n.sync}`] : []),
    "---",
    n.texte,
  ].join("\n");
}

/**
 * Relit un fichier de note. Tolérant : un fichier sans en-tête (créé à la main
 * dans le dossier) devient une note dont le titre est la première ligne.
 */
export function fichierVersNote(contenu: string, idParDefaut: Id, espaceParDefaut?: Id): NoteCoffre {
  const texteNormalise = contenu.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texteNormalise);
  if (!m) {
    const premiere = texteNormalise.split("\n").find((l) => l.trim()) ?? "";
    return {
      id: idParDefaut, titre: premiere.replace(/^#+\s*/, "").slice(0, 120), texte: texteNormalise, modifieLe: new Date(0).toISOString(),
      ...(espaceParDefaut ? { espaceId: espaceParDefaut } : {}),
    };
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
  const espaceId = lire("espace") ?? espaceParDefaut;
  return {
    id: id && ID_FICHIER.test(id) ? id : idParDefaut,
    titre: lire("titre") ?? "",
    ...(espaceId ? { espaceId } : {}),
    texte: m[2] ?? "",
    modifieLe: lire("modifie") ?? new Date(0).toISOString(),
    ...(lire("cree") ? { creeLe: lire("cree") as string } : {}),
    ...(lire("creneau") ? { creneauId: lire("creneau") as string } : {}),
    ...(lire("privee") === "true" ? { privee: true } : {}),
    ...(adresseWebValide(lire("source") ?? "") ? { sourceWeb: lire("source") as string } : {}),
    ...(/^[0-9a-z]{9}-[0-9a-z]{4}-[A-Za-z0-9-]{1,64}$/.test(lire("version") ?? "") ? { hlc: lire("version") as string } : {}),
    ...(/^[0-9a-z]{9}-[0-9a-z]{4}-[A-Za-z0-9-]{1,64}$/.test(lire("commune") ?? "") ? { sync: lire("commune") as string } : {}),
  };
}

/**
 * Les lignes qui commencent par « ? » deviennent des questions de révision.
 * Tolère l'échappement Markdown (« \? »).
 */
export function questionsDe(texte: string): string[] {
  return sansEncre(texte)
    .split("\n")
    .map((l) => l.trim())
    .map((l) => l.replace(/^\\\?/, "?"))
    .filter((l) => l.startsWith("?"))
    .map((l) => l.replace(/^\?\s*/, ""))
    .filter(Boolean);
}

/**
 * Titre affiché d'une note : son titre s'il en a un, sinon sa première ligne
 * non vide, sans syntaxe Markdown, coupée à 60 caractères.
 */
export function titreDeNote(n: { titre: string; texte: string }): string {
  if (n.titre.trim()) return n.titre.trim();
  const ligne = sansEncre(n.texte).split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  const brut = ligne
    .replace(/^(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|\\?\?\s*)/, "")
    .replace(/(\*\*|__|\*|_|`|~~)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim();
  if (!brut) return "Sans titre";
  return brut.length > 60 ? `${brut.slice(0, 59).trimEnd()}…` : brut;
}

/** Une note sans titre ni contenu n'est jamais écrite sur le disque. */
export const noteVide = (n: { titre: string; texte: string }) => !n.titre.trim() && !n.texte.trim();
