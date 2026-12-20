/**
 * Exporter (J22, ADR 0019) : Markdown portable, encre en SVG autonome, nom de fichier sûr, zip.
 * Pur : aucune dépendance au navigateur ni à Tauri.
 */
import { contour, decoder, type BlocEncre } from "./encre.js";
import { masquerFormules } from "./formules.js";

const BLOC_ENCRE = /^```grio-encre[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;
const LIEN = /\[\[([^\[\]|\n]{1,200})(?:\|([^\[\]\n]{1,200}))?\]\]/g;
const echapperXml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Encre → SVG autonome (couleurs résolues, aucune référence externe). */
export function encreEnSvg(b: BlocEncre, couleur: (cle: string) => string): string {
  const chemins = b.traits.filter((t) => !b.effaces.includes(t.id)).map((t) =>
    `<path d="${contour(t)}" fill="${echapperXml(couleur(t.couleur))}"${t.outil === "surligneur" ? ' fill-opacity="0.32"' : ""}/>`);
  const titre = b.legende ? `<title>${echapperXml(b.legende)}</title>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${b.hauteur}" width="1000" height="${b.hauteur}">${titre}${chemins.join("")}</svg>\n`;
}

/** Nom de fichier sûr partout (Windows compris), unique dans `pris`. */
export function nomFichierSur(titre: string, extension: string, pris?: Set<string>): string {
  let base = titre.normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 80) || "Note";
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) base = `${base} (note)`;
  let nom = `${base}.${extension}`;
  for (let i = 2; pris?.has(nom.toLowerCase()); i++) nom = `${base} (${i}).${extension}`;
  pris?.add(nom.toLowerCase());
  return nom;
}

export interface OptionsPortable {
  /** `[[cible]]` (id ou titre) → titre lisible ; undefined = cible inconnue. */
  titreDe: (cible: string) => string | undefined;
  /** Dans un export de cours : `[[cible]]` → fichier .md voisin (lien relatif). */
  fichierDe?: (cible: string) => string | undefined;
  /** « svg » : images jointes (`images/…svg`) ; « mention » : texte « [dessin : légende] ». */
  encre: "svg" | "mention";
  couleur?: (cle: string) => string;
  /** Préfixe des images jointes, pour qu'elles restent uniques dans un zip. */
  prefixeImages?: string;
  questions: "garder" | "masquer_reponses";
}

export interface Portable { markdown: string; images: Array<{ nom: string; svg: string }> }

/** Trou à compléter : pas de « ___ » seul sur une ligne, qui serait un trait horizontal en Markdown. */
const TROU = "…………";

/**
 * Remplace les réponses des questions (« ? Q :: R » et réponses sur les lignes suivantes) par un trou,
 * et les rend à part, pour un « Corrigé » en fin de document.
 */
export function masquerReponses(texte: string): { texte: string; corrige: Array<{ question: string; reponse: string }> } {
  const lignes = texte.split("\n");
  const res: string[] = [];
  const corrige: Array<{ question: string; reponse: string }> = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i]!;
    const t = l.trim().replace(/^\\\?/, "?");
    if (!t.startsWith("?")) { res.push(l); continue; }
    const sep = masquerFormules(l).indexOf("::");
    if (sep >= 0) {
      corrige.push({ question: t.slice(0, masquerFormules(t).indexOf("::")).replace(/^\?\s*/, "").trim(), reponse: l.slice(sep + 2).trim() });
      res.push(`${l.slice(0, sep + 2)} ${TROU}`);
      continue;
    }
    res.push(l);
    const corps: string[] = [];
    let j = i + 1;
    for (; j < lignes.length; j++) {
      const s = lignes[j]!.trim();
      if (s.replace(/^\\\?/, "?").startsWith("?")) break;
      if (!s) { if (corps.length) break; continue; }
      corps.push(lignes[j]!);
    }
    if (corps.length) {
      res.push(TROU);
      corrige.push({ question: t.replace(/^\?\s*/, "").trim(), reponse: corps.join("\n").trim() });
    }
    i = j - 1;
  }
  return { texte: res.join("\n"), corrige };
}

/** « Corrigé » en fin de document, numéroté dans l'ordre des questions. */
export function corrigeMarkdown(corrige: ReadonlyArray<{ question: string; reponse: string }>): string {
  if (!corrige.length) return "";
  return `\n## Corrigé\n\n${corrige.map((c, i) => `${i + 1}. ${c.question} — ${c.reponse.replace(/\s*\n\s*/g, " ")}`).join("\n")}\n`;
}

export function markdownPortable(texte: string, o: OptionsPortable): Portable {
  const images: Portable["images"] = [];
  let md = texte.replace(/^---\n[\s\S]*?\n---\n/, "");
  md = md.replace(BLOC_ENCRE, (_t, corps: string) => {
    const b = decoder(corps);
    const legende = b?.legende ?? "";
    if (b && o.encre === "svg" && o.couleur) {
      const nom = `images/${o.prefixeImages ?? ""}dessin-${images.length + 1}.svg`;
      images.push({ nom, svg: encreEnSvg(b, o.couleur) });
      return `![${legende.replace(/[[\]]/g, "") || "Dessin"}](${nom})`;
    }
    return legende ? `*[dessin : ${legende}]*` : "*[dessin]*";
  });
  md = md.replace(LIEN, (_t, cible: string, affiche?: string) => {
    const titre = affiche ?? o.titreDe(cible) ?? cible;
    const f = o.fichierDe?.(cible);
    return f ? `[${titre.replace(/[[\]]/g, "")}](${encodeURI(f)})` : titre;
  });
  let fin = "";
  if (o.questions === "masquer_reponses") { const m = masquerReponses(md); md = m.texte; fin = corrigeMarkdown(m.corrige); }
  return { markdown: md.replace(/\s+$/, "") + "\n" + fin, images };
}

/* ---------- Zip « stocké » (sans compression) : simple, sûr, lisible partout ---------- */

const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(o: Uint8Array): number { let c = 0xffffffff; for (const b of o) c = TABLE[(c ^ b) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** Archive zip de fichiers (chemins en UTF-8, date fixe : même entrée → même archive). */
export function zip(fichiers: Array<{ nom: string; contenu: string | Uint8Array }>): Uint8Array {
  const enc = new TextEncoder();
  const morceaux: Uint8Array[] = [], central: Uint8Array[] = [];
  let decalage = 0;
  const DATE = 0x5a21, HEURE = 0x0000; // 1er janv. 2025, 00:00
  for (const f of fichiers) {
    const nom = enc.encode(f.nom.replace(/\\/g, "/").replace(/^\/+/, "").replace(/(^|\/)\.\.(\/|$)/g, "$1_$2"));
    const data = typeof f.contenu === "string" ? enc.encode(f.contenu) : f.contenu;
    const crc = crc32(data);
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true);
    l.setUint16(10, HEURE, true); l.setUint16(12, DATE, true); l.setUint32(14, crc, true);
    l.setUint32(18, data.length, true); l.setUint32(22, data.length, true); l.setUint16(26, nom.length, true); l.setUint16(28, 0, true);
    morceaux.push(new Uint8Array(l.buffer), nom, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, HEURE, true); c.setUint16(14, DATE, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nom.length, true); c.setUint32(42, decalage, true);
    central.push(new Uint8Array(c.buffer), nom);
    decalage += 30 + nom.length + data.length;
  }
  const tailleCentrale = central.reduce((s, x) => s + x.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentrale, true); fin.setUint32(16, decalage, true);
  const tout = [...morceaux, ...central, new Uint8Array(fin.buffer)];
  const res = new Uint8Array(tout.reduce((s, x) => s + x.length, 0));
  let p = 0; for (const x of tout) { res.set(x, p); p += x.length; }
  return res;
}
