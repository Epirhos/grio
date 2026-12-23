/**
 * Photos du tableau (J26, ADR 0023). L'image est décodée par la vue web, redimensionnée (2000 px),
 * ré-encodée en JPEG (EXIF et position GPS retirés), puis écrite dans `pieces/<id>.jpg` du coffre.
 * La reconnaissance du texte se fait sur l'appareil : jamais en ligne.
 */
import { invoke } from "@tauri-apps/api/core";
import { dansApp } from "../etat/stockage";
import { nouvelId } from "../etat/magasin";

export const TAILLE_MAX_IMPORT = 25 * 1024 * 1024;
export const PIXELS_MAX = 40_000_000;
export const COTE_CIBLE = 2000;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const MOTIF = /^pieces\/([A-Za-z0-9-]{1,64})\.jpg$/;

export const idDePiece = (src: string) => MOTIF.exec(src)?.[1];
export const cheminPiece = (id: string) => `pieces/${id}.jpg`;
/** Ids des pièces utilisées par un texte Markdown. */
export function piecesDuTexte(texte: string): string[] {
  return [...texte.matchAll(/\]\(pieces\/([A-Za-z0-9-]{1,64})\.jpg\)/g)].map((m) => m[1]!);
}

export class ErreurImage extends Error {}

export async function preparerImage(f: Blob): Promise<Uint8Array> {
  if (f.size > TAILLE_MAX_IMPORT) throw new ErreurImage("Image trop lourde (25 Mo au plus).");
  if (f.type && !TYPES.has(f.type)) throw new ErreurImage("Format non pris en charge : JPEG, PNG, WebP ou HEIC.");
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(f, { imageOrientation: "from-image" }); }
  catch { throw new ErreurImage("Cette image ne s'ouvre pas sur cet appareil."); }
  if (bmp.width * bmp.height > PIXELS_MAX) { bmp.close(); throw new ErreurImage("Image trop grande (40 mégapixels au plus)."); }
  const k = Math.min(1, COTE_CIBLE / Math.max(bmp.width, bmp.height));
  const l = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const toile = document.createElement("canvas");
  toile.width = l; toile.height = h;
  const ctx = toile.getContext("2d");
  if (!ctx) throw new ErreurImage("Impossible de préparer l'image.");
  ctx.drawImage(bmp, 0, 0, l, h);
  bmp.close();
  // Ré-encodage : un JPEG neuf, sans aucune métadonnée de l'original.
  const blob = await new Promise<Blob | null>((r) => toile.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new ErreurImage("Impossible de préparer l'image.");
  return new Uint8Array(await blob.arrayBuffer());
}

/* Navigateur (démonstration) : pièces en mémoire seulement. */
const memoire = new Map<string, Uint8Array>();
const urls = new Map<string, string>();

export async function enregistrerPiece(octets: Uint8Array): Promise<string> {
  const id = nouvelId();
  if (dansApp()) await invoke("enregistrer_piece", octets, { headers: { "x-piece": id } });
  else memoire.set(id, octets);
  urls.set(id, URL.createObjectURL(new Blob([octets as BlobPart], { type: "image/jpeg" })));
  return id;
}

export async function octetsPiece(id: string): Promise<Uint8Array> {
  if (!dansApp()) { const o = memoire.get(id); if (!o) throw new Error("introuvable"); return o; }
  return new Uint8Array(await invoke<ArrayBuffer>("lire_piece", { id }));
}

/** URL `blob:` d'une pièce (mise en cache). */
export async function urlPiece(id: string): Promise<string> {
  const deja = urls.get(id);
  if (deja) return deja;
  const u = URL.createObjectURL(new Blob([(await octetsPiece(id)) as BlobPart], { type: "image/jpeg" }));
  urls.set(id, u);
  return u;
}

const android = () => /android/i.test(navigator.userAgent);
const base64 = (o: Uint8Array) => { let s = ""; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000)); return btoa(s); };

/** Texte reconnu (lignes), ou null si aucun moteur sur cet appareil. */
export async function reconnaitreTexte(id: string): Promise<string | null> {
  if (!dansApp()) return null;
  try {
    if (android()) {
      const lire = invoke<{ texte: string }>("plugin:ocr|reconnaitre", { image: base64(await octetsPiece(id)) });
      const delai = new Promise<never>((_, non) => window.setTimeout(() => non(new Error("trop long")), 15_000));
      return (await Promise.race([lire, delai])).texte;
    }
    return await invoke<string>("reconnaitre_texte", { id });
  } catch (e) {
    if (String(e).includes("indisponible")) return null;
    throw e;
  }
}

/** Réglage : reconnaissance automatique après une photo (oui par défaut). */
export const ocrAuto = () => localStorage.getItem("grio.ocr") !== "non";
export const reglerOcrAuto = (oui: boolean) => localStorage.setItem("grio.ocr", oui ? "oui" : "non");

/** Range les pièces que plus aucune note n'utilise (corbeille 30 jours, côté coffre). */
export function rangerPieces(textes: readonly string[]) {
  if (!dansApp()) return;
  const utilisees = [...new Set(textes.flatMap(piecesDuTexte))];
  void invoke("ranger_pieces", { utilisees }).catch(() => {});
}

/** Identifiants des documents joints (blocs « grio-document ») d'un texte de note. */
export function documentsDuTexte(texte: string): string[] {
  const ids: string[] = [];
  for (const m of texte.matchAll(/```grio-document\s*\n([^\n]*)/g)) {
    const id = /"id"\s*:\s*"([A-Za-z0-9-]{1,64})"/.exec(m[1] ?? "")?.[1];
    if (id) ids.push(id);
  }
  return ids;
}

/** Même ménage pour les documents joints (J51) : corbeille 30 jours, un document réutilisé en revient. */
export function rangerDocuments(textes: readonly string[]) {
  if (!dansApp()) return;
  const utilises = [...new Set(textes.flatMap(documentsDuTexte))];
  void invoke("ranger_documents", { utilises }).catch(() => {});
}

/** Texte alternatif automatique : « Photo du tableau, 20 déc. ». */
export const altPhoto = () => `Photo du tableau, ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;

/** Bloc inséré sous la photo : le texte reconnu, à relire. */
export function blocTexteReconnu(texte: string): string {
  const lignes = texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lignes.length ? `> **Texte reconnu — à vérifier**\n${lignes.map((l) => `> ${l.replace(/^([#>*+-]|\d+\.)\s/, "\\$1 ")}`).join("\n")}` : "";
}

export { nouvelId as _nouvelIdPiece };
