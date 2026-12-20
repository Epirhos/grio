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
  /** Titre rempli par Grio à la fermeture (J46) : recalculé tant que l'élève ne l'a pas écrit lui-même. */
  titreAuto?: boolean;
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
    ...(n.titreAuto ? ["titre_auto: true"] : []),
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
    ...(lire("titre_auto") === "true" ? { titreAuto: true } : {}),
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

/**
 * Titre proposé à la fermeture d'une note sans titre (J46) : le premier intertitre (# ou ##),
 * sinon la première phrase coupée à 6 mots, sinon « Note du 20/12 ». Règle locale, sans IA ni réseau.
 */
export function titreAutomatique(texte: string, creeLe?: string): string {
  const propre = (l: string) => l
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_t, a: string, b?: string) => b ?? a)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\$\$[^$]*\$\$|\$[^$\n]*\$/g, " ")
    .replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|\\?\?\s*)/, "")
    .replace(/(\*\*|__|\*|_|`|~~|==|<\/?[a-z][^>]*>)/gi, "")
    .replace(/\[écriture manuscrite[^\]]*\]/g, " ")
    .replace(/\s+/g, " ").trim();
  const lignes = sansEncre(texte).split("\n");
  const inter = lignes.find((l) => /^#{1,2}\s+\S/.test(l));
  if (inter) {
    const t = propre(inter);
    if (t) return t.length > 80 ? `${t.slice(0, 79).trimEnd()}…` : t;
  }
  for (const l of lignes) {
    const t = propre(l);
    if (!t || !/[\p{L}\p{N}]/u.test(t)) continue;
    const phrase = (t.split(/(?<=[.?!…:;])\s/)[0] ?? t).replace(/\s*[.:;,]+$/, "").trim();
    const mots = phrase.split(" ");
    const court = mots.slice(0, 6).join(" ");
    return mots.length > 6 ? `${court}…` : court;
  }
  const d = creeLe ? new Date(creeLe) : new Date();
  return `Note du ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Une note sans titre ni contenu n'est jamais écrite sur le disque. */
export const noteVide = (n: { titre: string; texte: string }) => !n.titre.trim() && !n.texte.trim();
