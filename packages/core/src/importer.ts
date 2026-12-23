/**
 * Importer des fichiers dans les notes (J49, ADR 0046) : Markdown, texte, Word (.docx), PDF.
 * Pur et hors ligne : la décompression est fournie par l'appelant (DecompressionStream dans l'app,
 * zlib dans les tests). Rien n'est exécuté du fichier : on n'en lit que le texte.
 */

/** Décompresse un flux « deflate » (zlib) ou « deflate-raw » (zip). */
export type Inflater = (octets: Uint8Array, format: "deflate" | "deflate-raw") => Promise<Uint8Array>;

export interface FichierImporte { titre: string; texte: string; avertissement?: string }

export const TAILLE_IMPORT_MAX = 25 * 1024 * 1024;
export const EXTENSIONS_IMPORT = [".md", ".markdown", ".txt", ".docx", ".pdf", ".csv"] as const;
/** Bornes d'un tableau importé : au-delà, c'est un tableur, pas une note. */
export const CSV_LIGNES_MAX = 500;
export const CSV_COLONNES_MAX = 30;

const sansExtension = (nom: string) => nom.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || "Import";
const decoder = (o: Uint8Array) => new TextDecoder("utf-8").decode(o);

/* ------------------------------------------------------------------ */
/* Markdown et texte                                                   */
/* ------------------------------------------------------------------ */

/** Markdown d'ailleurs (Obsidian, Notion…) : entête YAML retirée, titre = premier « # » ou nom du fichier. */
export function markdownImporte(texte: string, nom: string): FichierImporte {
  let t = texte.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  t = t.replace(/^---\n[\s\S]*?\n---\n?/, "");
  const h1 = t.match(/^#\s+(.+)$/m);
  const titre = (h1?.[1] ?? sansExtension(nom)).trim().slice(0, 200);
  if (h1 && t.trimStart().startsWith(h1[0])) t = t.trimStart().slice(h1[0].length);
  return { titre, texte: t.trim() + "\n" };
}

/* ------------------------------------------------------------------ */
/* Zip (pour .docx)                                                    */
/* ------------------------------------------------------------------ */

/** Lit une entrée d'un zip par son nom (répertoire central ; méthodes 0 et 8). */
export async function entreeZip(o: Uint8Array, nom: string, inflater: Inflater): Promise<Uint8Array | null> {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  let fin = -1;
  for (let i = o.length - 22; i >= Math.max(0, o.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) return null;
  const n = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  for (let k = 0; k < n && p + 46 <= o.length; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) return null;
    const methode = v.getUint16(p + 10, true), taille = v.getUint32(p + 20, true);
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nomEntree = decoder(o.subarray(p + 46, p + 46 + ln));
    if (nomEntree === nom) {
      const debut = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const donnees = o.subarray(debut, debut + taille);
      if (methode === 0) return donnees;
      if (methode === 8) return inflater(donnees, "deflate-raw");
      return null;
    }
    p += 46 + ln + le + lc;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Word (.docx)                                                        */
/* ------------------------------------------------------------------ */

const entites = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&amp;/g, "&");
const echapperMd = (s: string) => s.replace(/([*_`\[\]])/g, "\\$1");

/** document.xml → Markdown : titres, listes, gras, italique, tableaux simples. La mise en page fine est perdue. */
export function docxEnMarkdown(xml: string): string {
  const corps = xml.match(/<w:body>([\s\S]*)<\/w:body>/)?.[1] ?? xml;
  const sortie: string[] = [];
  const paragraphe = (p: string) => {
    const style = p.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "";
    // Titre du document → « # » (devient le titre de la note) ; Titre 1 → « ## », etc.
    const niveau = /^(Title|Titre)$/i.test(style) ? 0.5 : Number(style.match(/^(?:Heading|Titre)(\d)$/i)?.[1] ?? 0);
    const liste = /<w:numPr>/.test(p) ? Number(p.match(/<w:ilvl w:val="(\d+)"/)?.[1] ?? 0) : -1;
    let texte = "";
    for (const r of p.match(/<w:r[ >][\s\S]*?<\/w:r>/g) ?? []) {
      const t = [...r.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)].map((m) => (m[0].startsWith("<w:tab") ? "\t" : m[0].startsWith("<w:br") ? "\n" : echapperMd(entites(m[1] ?? "")))).join("");
      if (!t) continue;
      const gras = /<w:b\/>|<w:b w:val="(?:1|true)"\/>/.test(r), ital = /<w:i\/>|<w:i w:val="(?:1|true)"\/>/.test(r);
      const nu = t.trim();
      texte += !nu || niveau ? t : t.replace(nu, `${gras ? "**" : ""}${ital ? "_" : ""}${nu}${ital ? "_" : ""}${gras ? "**" : ""}`);
    }
    texte = texte.replace(/\*\*\*\*/g, "");
    if (!texte.trim()) return "";
    if (niveau) return `${niveau < 1 ? "#" : "#".repeat(Math.min(6, niveau + 1))} ${texte.trim()}`;
    if (liste >= 0) return `${"  ".repeat(liste)}- ${texte.trim()}`;
    return texte.trim();
  };
  for (const bloc of corps.match(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g) ?? []) {
    if (bloc.startsWith("<w:tbl>")) {
      const lignes = (bloc.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? []).map((tr) => (tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? []).map((tc) => (tc.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []).map(paragraphe).filter(Boolean).join(" ").replace(/\|/g, "\\|")));
      const l = Math.max(0, ...lignes.map((x) => x.length));
      if (!l) continue;
      const ligne = (c: string[]) => `| ${Array.from({ length: l }, (_, i) => c[i] ?? "").join(" | ")} |`;
      sortie.push([ligne(lignes[0]!), `|${" --- |".repeat(l)}`, ...lignes.slice(1).map(ligne)].join("\n"));
    } else {
      const p = paragraphe(bloc);
      if (p) sortie.push(p);
    }
  }
  // Listes collées entre elles, le reste séparé par une ligne vide.
  return sortie.reduce((acc, b, i) => acc + (i === 0 ? "" : /^\s*- /.test(b) && /^\s*- /.test(sortie[i - 1]!) ? "\n" : "\n\n") + b, "").trim() + "\n";
}

export async function docxImporte(o: Uint8Array, nom: string, inflater: Inflater): Promise<FichierImporte> {
  const doc = await entreeZip(o, "word/document.xml", inflater);
  if (!doc) throw new Error("Ce fichier Word n'a pas pu être lu (format .docx attendu).");
  const r = markdownImporte(docxEnMarkdown(decoder(doc)), nom);
  return { ...r, titre: r.titre.replace(/\\/g, "") };
}

/* ------------------------------------------------------------------ */
/* PDF : le texte seulement                                            */
/* ------------------------------------------------------------------ */

const latin1 = (o: Uint8Array) => { let s = ""; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return s; };

/** Table ToUnicode (bfchar, bfrange) : code de glyphe → texte. */
export function lireCMap(cmap: string): { table: Map<number, string>; octets: number } {
  const table = new Map<number, string>();
  const hexTexte = (h: string) => { let s = ""; for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return h.length === 2 ? String.fromCharCode(parseInt(h, 16)) : s; };
  let octets = 1;
  for (const b of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of b[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) { table.set(parseInt(m[1]!, 16), hexTexte(m[2]!)); octets = Math.max(octets, m[1]!.length / 2); }
  }
  for (const b of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of b[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]+)>|\[([^\]]*)\])/g)) {
      const a = parseInt(m[1]!, 16), z = parseInt(m[2]!, 16);
      octets = Math.max(octets, m[1]!.length / 2);
      if (z - a > 65535) continue;
      if (m[4]) { const base = parseInt(m[4], 16); for (let c = a; c <= z; c++) table.set(c, String.fromCharCode(base + c - a)); }
      else { const l = [...(m[5] ?? "").matchAll(/<([0-9a-fA-F]+)>/g)]; l.forEach((x, i) => table.set(a + i, hexTexte(x[1]!))); }
    }
  }
  return { table, octets };
}

const WIN = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
const caractereSimple = (c: number) => (c >= 0x80 && c < 0xa0 ? WIN[c - 0x80]! : String.fromCharCode(c));

/** Texte d'un flux de contenu : opérateurs Tj, TJ, ', ", Td, T*, ET ; polices avec ou sans ToUnicode. */
export function texteDeFlux(flux: string, polices: Map<string, { table: Map<number, string>; octets: number }>): string {
  let sortie = "", police: { table: Map<number, string>; octets: number } | undefined;
  const decoderChaine = (octetsBruts: number[]) => {
    if (police?.table.size) {
      let s = "";
      for (let i = 0; i + police.octets <= octetsBruts.length; i += police.octets) {
        let c = 0; for (let k = 0; k < police.octets; k++) c = c * 256 + octetsBruts[i + k]!;
        s += police.table.get(c) ?? "";
      }
      return s;
    }
    return octetsBruts.map(caractereSimple).join("");
  };
  const litterale = (s: string, i: number): [number[], number] => {
    const o: number[] = []; let prof = 1; i++;
    while (i < s.length && prof > 0) {
      const c = s[i]!;
      if (c === "\\") {
        const n = s[i + 1]!;
        const esc: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, "(": 40, ")": 41, "\\": 92 };
        if (n in esc) { o.push(esc[n]!); i += 2; continue; }
        const oct = s.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0];
        if (oct) { o.push(parseInt(oct, 8) & 255); i += 1 + oct.length; continue; }
        i += 2; continue;
      }
      if (c === "(") prof++;
      if (c === ")") { prof--; if (!prof) break; }
      o.push(c.charCodeAt(0) & 255); i++;
    }
    return [o, i + 1];
  };
  const hex = (h: string) => { const t = h.replace(/\s/g, ""); const o: number[] = []; for (let i = 0; i < t.length; i += 2) o.push(parseInt((t.slice(i, i + 2) + "0").slice(0, 2), 16)); return o; };
  let i = 0, pile: string[] = [];
  const morceaux: number[][] = [];
  while (i < flux.length) {
    const c = flux[i]!;
    if (c === "(") { const [o, j] = litterale(flux, i); morceaux.push(o); i = j; continue; }
    if (c === "<" && flux[i + 1] !== "<") { const j = flux.indexOf(">", i); morceaux.push(hex(flux.slice(i + 1, j))); i = j + 1; continue; }
    if (c === "[") { morceaux.length = 0; i++; continue; }
    if (c === "]") { i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    const m = flux.slice(i).match(/^(\/[^\s/\[\]()<>]+|[-+]?\d*\.?\d+|[A-Za-z'"*]+|.)/);
    const jeton = m?.[0] ?? c;
    i += jeton.length;
    if (/^[-+]?\d*\.?\d+$/.test(jeton)) {
      // Dans un TJ, un grand écart vaut un espace.
      if (Number(jeton) < -180 && morceaux.length) morceaux.push([32]);
      pile.push(jeton); continue;
    }
    if (jeton.startsWith("/")) { pile.push(jeton); continue; }
    switch (jeton) {
      case "Tf": police = polices.get(pile[pile.length - 2]?.slice(1) ?? ""); break;
      case "Tj": case "TJ": sortie += morceaux.map((o) => (o.length === 1 && o[0] === 32 && police?.table.size ? " " : decoderChaine(o))).join(""); break;
      case "'": case "\"": sortie += "\n" + morceaux.map(decoderChaine).join(""); break;
      case "T*": sortie += "\n"; break;
      case "Td": case "TD": if (Number(pile[pile.length - 1] ?? 0) !== 0) sortie += "\n"; else if (!sortie.endsWith(" ")) sortie += " "; break;
      case "Tm": sortie += "\n"; break;
      case "ET": if (!sortie.endsWith("\n")) sortie += "\n"; break;
    }
    morceaux.length = 0; pile = [];
  }
  return sortie;
}

/**
 * PDF → texte, au mieux : flux compressés (Flate) ou non, polices avec ToUnicode.
 * Un PDF scanné (images seulement) ne donne rien : on le dit, sans inventer.
 */
export async function pdfImporte(o: Uint8Array, nom: string, inflater: Inflater): Promise<FichierImporte> {
  const brut = latin1(o);
  if (!brut.startsWith("%PDF")) throw new Error("Ce fichier n'est pas un PDF.");
  if (/\/Encrypt\b/.test(brut)) throw new Error("Ce PDF est protégé : Grio ne peut pas en lire le texte.");
  const objets = new Map<string, { dict: string; flux?: Uint8Array }>();
  for (const m of brut.matchAll(/(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g)) {
    const corps = m[3]!;
    const s = corps.indexOf("stream");
    if (s < 0) { objets.set(m[1]!, { dict: corps }); continue; }
    const dict = corps.slice(0, s);
    let debut = m.index! + m[0].indexOf("stream") + 6;
    if (brut[debut] === "\r") debut++;
    if (brut[debut] === "\n") debut++;
    // Longueur déclarée si elle est directe ; sinon jusqu'à « endstream », fin de ligne retirée
    // (le décompresseur du navigateur refuse tout octet après la fin du flux).
    let fin = brut.lastIndexOf("endstream", m.index! + m[0].length);
    const longueur = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/)?.[1];
    if (longueur && debut + Number(longueur) <= fin) fin = debut + Number(longueur);
    else while (fin > debut && (brut[fin - 1] === "\n" || brut[fin - 1] === "\r")) fin--;
    let donnees = o.subarray(debut, fin);
    if (/\/FlateDecode/.test(dict)) { try { donnees = await inflater(donnees, "deflate"); } catch { continue; } }
    else if (/\/Filter/.test(dict)) continue; // images (DCT, JBIG2…) : pas de texte
    objets.set(m[1]!, { dict, flux: donnees });
  }
  // Polices : nom de ressource → table ToUnicode.
  const polices = new Map<string, { table: Map<number, string>; octets: number }>();
  const ref = (s: string | undefined) => s?.match(/(\d+)\s+\d+\s+R/)?.[1];
  for (const { dict } of objets.values()) {
    const bloc = dict.match(/\/Font\s*<<([\s\S]*?)>>/)?.[1] ?? (dict.match(/\/Font\s+(\d+\s+\d+\s+R)/) ? objets.get(ref(dict.match(/\/Font\s+(\d+\s+\d+\s+R)/)?.[1])!)?.dict.match(/<<([\s\S]*)>>/)?.[1] : undefined);
    for (const m of (bloc ?? "").matchAll(/\/([^\s/]+)\s+(\d+)\s+\d+\s+R/g)) {
      const pol = objets.get(m[2]!);
      const tu = ref(pol?.dict.match(/\/ToUnicode\s+(\d+\s+\d+\s+R)/)?.[1]);
      const cmap = tu ? objets.get(tu)?.flux : undefined;
      if (cmap && !polices.has(m[1]!)) polices.set(m[1]!, lireCMap(latin1(cmap)));
    }
  }
  // Pages dans l'ordre des flux de contenu référencés par /Contents.
  const contenus: string[] = [];
  for (const { dict } of objets.values()) {
    if (!/\/Type\s*\/Page\b/.test(dict)) continue;
    const c = dict.match(/\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/)?.[1] ?? "";
    for (const r of c.matchAll(/(\d+)\s+\d+\s+R/g)) contenus.push(r[1]!);
  }
  const ids = contenus.length ? contenus : [...objets.entries()].filter(([, v]) => v.flux && /\bBT\b/.test(latin1(v.flux.subarray(0, 4000)))).map(([k]) => k);
  const pages = ids.map((id) => objets.get(id)?.flux).filter((f): f is Uint8Array => !!f).map((f) => texteDeFlux(latin1(f), polices));
  const texte = pages.map((p) => p.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim()).filter(Boolean).join("\n\n---\n\n");
  const lisible = texte.replace(/[^\p{L}\p{N}]/gu, "").length;
  if (lisible < 20) return { titre: sansExtension(nom), texte: "", avertissement: "Ce PDF ne contient pas de texte lisible (document scanné ?). Ajoute-le plutôt en photo dans la note." };
  return { titre: sansExtension(nom), texte: texte + "\n" };
}

/** Point d'entrée : choisit le lecteur selon l'extension. */
/* ------------------------------------------------------------------ */
/* CSV → tableau (J51)                                                 */
/* ------------------------------------------------------------------ */

/** UTF-8 si valide, sinon Windows-1252 (Excel français enregistre souvent ainsi). */
function decoderTexteTableur(o: Uint8Array): string {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(o); }
  catch { return new TextDecoder("windows-1252").decode(o); }
}

/** Lit un CSV : séparateur deviné (« ; » d'Excel français, « , » ou tabulation), guillemets RFC 4180. */
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const premiere = t.slice(0, t.indexOf("\n") === -1 ? t.length : t.indexOf("\n"));
  const compte = (c: string) => premiere.split(c).length - 1;
  const sep = [";", "\t", ","].reduce((m, c) => (compte(c) > compte(m) ? c : m), ";");
  const lignes: string[][] = [];
  let ligne: string[] = [], cellule = "", guillemets = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') { cellule += '"'; i++; }
      else if (c === '"') guillemets = false;
      else cellule += c;
    } else if (c === '"' && cellule === "") guillemets = true;
    else if (c === sep) { ligne.push(cellule); cellule = ""; }
    else if (c === "\n") { ligne.push(cellule); lignes.push(ligne); ligne = []; cellule = ""; }
    else cellule += c;
  }
  if (cellule !== "" || ligne.length) { ligne.push(cellule); lignes.push(ligne); }
  return lignes.filter((l) => l.some((x) => x.trim() !== ""));
}

/** Tableau Markdown (GFM) : la première ligne sert d'en-tête. */
export function csvEnMarkdown(lignes: string[][]): { markdown: string; tronque: boolean } {
  const n = Math.min(CSV_COLONNES_MAX, Math.max(1, ...lignes.map((l) => l.length)));
  const tronque = lignes.length > CSV_LIGNES_MAX || lignes.some((l) => l.length > CSV_COLONNES_MAX);
  const cel = (x: string | undefined) => (x ?? "").trim().replace(/\n+/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
  const rang = (l: string[]) => `| ${Array.from({ length: n }, (_, i) => cel(l[i])).join(" | ")} |`;
  const [tete = [], ...corps] = lignes.slice(0, CSV_LIGNES_MAX);
  const md = [rang(tete), `| ${Array.from({ length: n }, () => "---").join(" | ")} |`, ...corps.map(rang)].join("\n") + "\n";
  return { markdown: md, tronque };
}

export function csvImporte(octets: Uint8Array, nom: string): FichierImporte {
  const lignes = lireCsv(decoderTexteTableur(octets));
  if (!lignes.length) return { titre: sansExtension(nom), texte: "", avertissement: "Ce fichier CSV est vide." };
  const { markdown, tronque } = csvEnMarkdown(lignes);
  return { titre: sansExtension(nom), texte: markdown, ...(tronque ? { avertissement: `Tableau limité à ${CSV_LIGNES_MAX} lignes et ${CSV_COLONNES_MAX} colonnes.` } : {}) };
}

export async function importerFichier(nom: string, octets: Uint8Array, inflater: Inflater): Promise<FichierImporte> {
  if (octets.length > TAILLE_IMPORT_MAX) throw new Error("Fichier trop lourd (25 Mo au plus).");
  const ext = nom.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
  if (ext === ".md" || ext === ".markdown") return markdownImporte(decoder(octets), nom);
  if (ext === ".txt") return { titre: sansExtension(nom), texte: decoder(octets).replace(/\r\n?/g, "\n").trim() + "\n" };
  if (ext === ".docx") return docxImporte(octets, nom, inflater);
  if (ext === ".pdf") return pdfImporte(octets, nom, inflater);
  if (ext === ".csv") return csvImporte(octets, nom);
  throw new Error("Format non pris en charge : Markdown, texte, Word (.docx), PDF ou CSV.");
}
