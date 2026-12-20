/**
 * Page gardée hors ligne (S5, J32, ADR 0029) : blocs lisibles extraits d'une page web → Markdown neutre.
 * Tout vient d'une page hostile : bornes, une ligne par bloc, aucune syntaxe active (carte « ? », formule « $ »,
 * lien de note « [[ », surlignage « == », HTML). Logique pure.
 */
export type TypeBloc = "h1" | "h2" | "h3" | "p" | "li" | "ol" | "q" | "code";
export interface BlocPage { t: TypeBloc; x: string }
export interface PageLue { titre: string; url: string; site?: string; auteur?: string; date?: string; blocs: readonly BlocPage[] }

export const BLOCS_MAX = 2000;
export const CARACTERES_MAX = 100_000;
const TYPES = new Set<TypeBloc>(["h1", "h2", "h3", "p", "li", "ol", "q", "code"]);

/** Texte d'un bloc rendu inerte en Markdown (une ligne, sans syntaxe active). */
export function neutraliser(s: string): string {
  return s
    // Contrôles, caractères invisibles et de direction (bidi) : jamais dans une note.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_{}[\]<>#|~$=]/g, (c) => `\\${c}`)
    // « ? » en tête ferait une carte (le lecteur retire « \ ») : point d'interrogation en italique, inerte.
    .replace(/^\?/, "_?_")
    .replace(/^([!+\-]|\d+[.)])/, "\\$1");
}

const dateFr = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };

/** Markdown de la note : en-tête de source, puis le texte. Rien que du texte, lien de source compris (URL validée http/https). */
export function pageEnMarkdown(p: PageLue, gardeeLe: string): { titre: string; markdown: string; tronquee: boolean } {
  let url = "";
  try { const u = new URL(p.url); if (u.protocol === "http:" || u.protocol === "https:") url = u.toString(); } catch { /* reste vide */ }
  const titre = neutraliser(p.titre).replace(/\\/g, "").slice(0, 200) || "Page sans titre";
  const infos = [p.site, p.auteur, p.date && dateFr(p.date) && `publié le ${dateFr(p.date)}`].map((x) => (x ? neutraliser(x).slice(0, 120) : "")).filter(Boolean);
  const lignes = [`> Source : ${url ? `[${neutraliser(p.titre).slice(0, 200) || "page"}](<${url.replace(/[<>\s]/g, encodeURIComponent)}>)` : "adresse inconnue"}${infos.length ? ` · ${infos.join(" · ")}` : ""} — gardée le ${dateFr(gardeeLe)}`, ""];
  let total = 0, tronquee = false, precedent: TypeBloc | null = null, rang = 0;
  for (const b of p.blocs.slice(0, BLOCS_MAX)) {
    if (!b || !TYPES.has(b.t) || typeof b.x !== "string") continue;
    const x = b.t === "code" ? b.x.replace(/`{3,}/g, "ʼʼʼ").slice(0, 4000) : neutraliser(b.x);
    if (!x.trim()) continue;
    if (total + x.length > CARACTERES_MAX) { tronquee = true; break; }
    total += x.length;
    rang = b.t === "ol" ? (precedent === "ol" ? rang + 1 : 1) : 0;
    const enListe = b.t === "li" || b.t === "ol";
    if (lignes.length && !(enListe && (precedent === "li" || precedent === "ol"))) lignes.push("");
    lignes.push(b.t === "h1" || b.t === "h2" ? `## ${x}` : b.t === "h3" ? `### ${x}` : b.t === "li" ? `- ${x}` : b.t === "ol" ? `${rang}. ${x}` : b.t === "q" ? `> ${x}` : b.t === "code" ? `\`\`\`\n${x}\n\`\`\`` : x);
    precedent = b.t;
  }
  if (p.blocs.length > BLOCS_MAX) tronquee = true;
  if (tronquee) lignes.push("", "*Page longue : la suite n'a pas été gardée.*");
  return { titre, markdown: `${lignes.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`, tronquee };
}
