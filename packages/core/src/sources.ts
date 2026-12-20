/**
 * Sources (J20, ADR 0017) : adresses, mots-clés du lanceur et citations.
 * Pur : aucune dépendance au navigateur ni à Tauri.
 */

/** Droit de citation : courte citation. Au-delà, on coupe ; au-delà de SEUIL_LONGUE, on invite à reformuler. */
export const LONGUEUR_MAX_EXTRAIT = 1500;
export const SEUIL_CITATION_LONGUE = 600;
export const citationLongue = (texte: string) => texte.length > SEUIL_CITATION_LONGUE;

/** Adresse tapée → URL http(s) normalisée, ou null si ce n'est pas une adresse. */
export function adresseWeb(saisie: string): string | null {
  const s = saisie.trim();
  if (!s || /\s/.test(s)) return null;
  const avecSchema = /^[a-z][a-z0-9+.-]*:/i.test(s);
  if (avecSchema && !/^https?:\/\//i.test(s)) return null;
  // Sans schéma : il faut un nom de domaine plausible (« fr.wikipedia.org », « ent.lycee.fr/x »).
  if (!avecSchema && !/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(s)) return null;
  try {
    const u = new URL(avecSchema ? s : `https://${s}`);
    if (u.username || u.password) return null;
    if (!/\.[a-z]{2,}$/i.test(u.hostname) && u.hostname !== "localhost") return null;
    return u.href;
  } catch { return null; }
}

export interface MotCle { cle: string; nom: string; modele: string }

/** Mots-clés intégrés : « wiki tcp », « def oronyme », « conj prendre », « trad apple ». */
export const MOTS_CLES: readonly MotCle[] = [
  { cle: "wiki", nom: "Wikipédia", modele: "https://fr.wikipedia.org/w/index.php?search=%s" },
  { cle: "def", nom: "CNRTL (définition)", modele: "https://www.cnrtl.fr/definition/%s" },
  { cle: "conj", nom: "Conjugaison (Le Conjugueur)", modele: "https://leconjugueur.lefigaro.fr/conjugaison/verbe/%s.html" },
  { cle: "trad", nom: "WordReference (anglais)", modele: "https://www.wordreference.com/enfr/%s" },
];

/** Ordre de présentation au premier usage (aucun présélectionné). Repli silencieux : DuckDuckGo. */
export type Moteur = "qwant" | "ecosia" | "duckduckgo" | "google";
export const MOTEURS: Record<Moteur, { nom: string; modele: string }> = {
  qwant: { nom: "Qwant", modele: "https://www.qwant.com/?q=%s" },
  ecosia: { nom: "Ecosia", modele: "https://www.ecosia.org/search?q=%s" },
  duckduckgo: { nom: "DuckDuckGo", modele: "https://duckduckgo.com/?q=%s" },
  google: { nom: "Google", modele: "https://www.google.com/search?q=%s" },
};

const remplir = (modele: string, q: string) => modele.replace("%s", encodeURIComponent(q.trim()));

/** « wiki tcp » → { nom: "Wikipédia", url } ; sinon null. */
export function motCle(saisie: string, extras: readonly MotCle[] = []): { nom: string; url: string } | null {
  const m = /^(\S+)\s+(.+)$/.exec(saisie.trim());
  if (!m) return null;
  const k = [...extras, ...MOTS_CLES].find((x) => x.cle.toLowerCase() === m[1]!.toLowerCase());
  return k ? { nom: k.nom, url: remplir(k.modele, m[2]!) } : null;
}

export const recherche = (q: string, moteur: Moteur) => remplir(MOTEURS[moteur].modele, q);

export interface Extrait {
  texte: string;
  url: string;
  titre?: string;
  auteur?: string;
  /** Date de publication telle que donnée par la page (AAAA-MM-JJ si possible). */
  date?: string;
  site?: string;
}

/** Nettoie ce que renvoie la page (non fiable) : types, longueurs, URL http(s). */
export function extraitValide(x: unknown): Extrait | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  const court = (v: unknown, n = 300) => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, n) : undefined);
  const texte = typeof o.texte === "string" ? o.texte.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, LONGUEUR_MAX_EXTRAIT) : "";
  const url = typeof o.url === "string" ? adresseWeb(o.url) : null;
  if (!texte || !url) return null;
  const e: Extrait = { texte, url };
  const titre = court(o.titre), auteur = court(o.auteur, 120), site = court(o.site, 120);
  const date = court(o.date, 40)?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (titre) e.titre = titre;
  if (auteur) e.auteur = auteur;
  if (date) e.date = date;
  if (site) e.site = site;
  return e;
}

/** Lien qui ramène au passage (fragment de texte), sans ancre précédente. */
export function lienPassage(url: string, texte: string): string {
  const mots = texte.replace(/\s+/g, " ").trim().split(" ");
  const enc = (s: string) => encodeURIComponent(s).replace(/-/g, "%2D");
  const base = url.split("#")[0]!;
  if (mots.length <= 8) return `${base}#:~:text=${enc(mots.join(" "))}`;
  return `${base}#:~:text=${enc(mots.slice(0, 4).join(" "))},${enc(mots.slice(-4).join(" "))}`;
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const dateFr = (d: string) => { const [a, m, j] = d.split("-").map(Number); return `${j} ${MOIS[(m ?? 1) - 1]} ${a}`; };

/** Échappe ce qui casserait le Markdown d'un libellé de lien. */
const libelle = (s: string) => s.replace(/([\\[\]*_`$<>])/g, "\\$1");

const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export type FormatCitation = "simple" | "apa";

/** Référence APA 7 (page web), adaptée au français : Auteur. (2024, 5 mars). *Titre*. Site. URL */
export function referenceApa(e: Extrait): string {
  const [a, m, j] = (e.date ?? "").split("-").map(Number);
  const date = a ? `(${a}${m && j ? `, ${j} ${MOIS_LONGS[m - 1]}` : ""})` : "(s.d.)";
  const titre = `*${libelle(e.titre ?? new URL(e.url).hostname)}*`;
  const tete = e.auteur ? `${libelle(e.auteur).replace(/\.$/, "")}. ${date}. ${titre}.` : `${titre}. ${date}.`;
  return `${tete}${e.site ? ` ${libelle(e.site)}.` : ""} <${e.url.replace(/>/g, "%3E")}>`;
}

/** Citation Markdown : extrait en bloc cité + ligne de source (titre, auteur, date, consulté le). */
export function citation(e: Extrait, consulteLe: string, format: FormatCitation = "simple"): string {
  const corps = e.texte.split("\n").map((l) => `> ${l.replace(/^([#>\-+*]|\d+\.)\s/, "\\$1 ").replace(/\$/g, "\\$")}`.trimEnd()).join("\n");
  const morceaux = [
    `[${libelle(e.titre ?? e.site ?? new URL(e.url).hostname)}](${lienPassage(e.url, e.texte).replace(/\)/g, "%29")})`,
    e.auteur && libelle(e.auteur),
    e.site && e.titre && libelle(e.site),
    e.date && dateFr(e.date),
    `consulté le ${dateFr(consulteLe)}`,
  ].filter(Boolean);
  if (format === "apa") return `${corps}\n>\n> — ${referenceApa(e)} [Voir le passage](${lienPassage(e.url, e.texte).replace(/\)/g, "%29")})\n`;
  return `${corps}\n>\n> — ${morceaux.join(", ")}\n`;
}

/** Site épinglé (collection synchronisée « sites ») : proposé dans Ctrl K, rattachable à un cours. */
export interface SiteEpingle { id: string; titre: string; url: string; espaceId?: string; hlc?: string; sync?: string }

export function siteValide(x: unknown): x is SiteEpingle {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.titre === "string" && o.titre.length <= 300
    && typeof o.url === "string" && o.url.length <= 2048 && adresseWeb(o.url) === o.url
    && (o.espaceId === undefined || typeof o.espaceId === "string");
}

/** Sources d'une note : premier lien de chaque ligne « > — … » laissée par une citation (simple ou APA), sans doublon. */
export function sourcesDeNote(texte: string): Array<{ titre: string; url: string }> {
  const vus = new Set<string>();
  const res: Array<{ titre: string; url: string }> = [];
  const sansEchap = (x: string) => x.replace(/\\(.)/g, "$1");
  for (const ligne of texte.split("\n")) {
    if (!ligne.startsWith("> — ")) continue;
    const reste = ligne.slice(4);
    const lien = /\]\((https?:\/\/[^\s)]+)\)|<(https?:\/\/[^\s>]+)>/.exec(reste);
    const brut = lien?.[1] ?? lien?.[2];
    if (!brut) continue;
    const url = brut.split("#")[0]!;
    if (vus.has(url)) continue;
    vus.add(url);
    const crochets = /^\[((?:\\.|[^\]\\])+)\]\(/.exec(reste)?.[1];
    const italique = /\*((?:\\.|[^*\\])+)\*/.exec(reste)?.[1];
    let titre = crochets ?? italique;
    if (!titre) { try { titre = new URL(url).hostname; } catch { continue; } }
    res.push({ titre: sansEchap(titre), url });
  }
  return res;
}
