/**
 * « Convertir en texte » (J51) : l'écriture manuscrite d'un dessin devient du texte tapé.
 * L'encre est rendue en noir sur blanc dans un PNG, puis reconnue sur l'appareil :
 * Windows.Media.Ocr sur ordinateur, ML Kit sur Android. Rien ne sort de l'appareil.
 */
import { invoke } from "@tauri-apps/api/core";
import { boite, contour, type Trait } from "@grio/core";
import { dansApp } from "../etat/stockage";

/** Le moteur Windows refuse les images de plus de 2 600 px de côté. */
const COTE_MAX = 2600;
const MARGE = 30;

async function rendrePng(traits: readonly Trait[]): Promise<Uint8Array | null> {
  const b = boite(traits);
  if (!b) return null;
  const l = b.l + 2 * MARGE, h = b.h + 2 * MARGE;
  // Assez grand pour que les lettres fassent quelques dizaines de pixels, sans dépasser le plafond.
  const echelle = Math.min(3, COTE_MAX / l, COTE_MAX / h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(l * echelle));
  c.height = Math.max(1, Math.round(h * echelle));
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.setTransform(echelle, 0, 0, echelle, (MARGE - b.x) * echelle, (MARGE - b.y) * echelle);
  ctx.fillStyle = "#000";
  for (const t of traits) ctx.fill(new Path2D(contour(t)));
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

const base64 = (o: Uint8Array) => { let s = ""; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000)); return btoa(s); };

/** Texte reconnu ; null si aucun moteur n'existe sur cet appareil (navigateur, Linux, macOS pour l'instant). */
export async function texteDeLEncre(traits: readonly Trait[]): Promise<string | null> {
  if (!dansApp()) return null;
  const encre = traits.filter((t) => t.outil !== "surligneur");
  const png = await rendrePng(encre);
  if (!png) return "";
  try {
    if (/android/i.test(navigator.userAgent)) {
      const lire = invoke<{ texte: string }>("plugin:ocr|reconnaitre", { image: base64(png) });
      const delai = new Promise<never>((_, non) => window.setTimeout(() => non(new Error("trop long")), 15_000));
      return (await Promise.race([lire, delai])).texte;
    }
    return await invoke<string>("reconnaitre_image", png);
  } catch (e) {
    if (String(e).includes("indisponible")) return null;
    throw e;
  }
}
