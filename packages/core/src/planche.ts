/**
 * Planche (A5, J42, ADR 0039) : surface libre attachée à une note, pour relier les idées. Logique pure.
 * Six objets (texte, post-it, image, source, renvoi, tracé) et des flèches ; aucune mise en forme fine.
 * Coordonnées « monde » : 1 unité = 1 px au zoom 100 %.
 */
import type { Id, IsoDateTime } from "./model.js";
import { contour, simplifier, type Trait } from "./encre.js";

export const OBJETS_MAX = 500;
export const TEINTES_POSTIT = 4;

interface Base { id: Id; x: number; y: number }
export type ObjetPlanche =
  | (Base & { type: "texte"; texte: string; l: number })
  | (Base & { type: "postit"; texte: string; teinte: number })
  | (Base & { type: "image"; pieceId: string; l: number; h: number; legende?: string })
  | (Base & { type: "source"; url: string; citation: string; auteur?: string })
  | (Base & { type: "renvoi"; cible: { type: "note" | "tache"; id: Id } })
  | (Base & { type: "trace"; trait: Trait });

export interface Fleche { id: Id; de: Id; vers: Id }

export interface Planche {
  /** Une planche par note : id = id de la note. */
  id: Id;
  objets: ObjetPlanche[];
  fleches: Fleche[];
  modifieLe: IsoDateTime;
  hlc?: string;
  sync?: string;
}

export const plancheVide = (noteId: Id, maintenant: IsoDateTime): Planche => ({ id: noteId, objets: [], fleches: [], modifieLe: maintenant });

const lignes = (t: string, parLigne: number) => t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / parLigne)), 0);

/** Boîte d'un objet (taille du texte unique : 15 px, ~8 px par caractère). */
export function boiteObjet(o: ObjetPlanche): { x: number; y: number; l: number; h: number } {
  switch (o.type) {
    case "texte": return { x: o.x, y: o.y, l: o.l, h: 16 + 22 * lignes(o.texte || " ", Math.max(8, Math.floor(o.l / 8))) };
    case "postit": return { x: o.x, y: o.y, l: 180, h: Math.max(180, 28 + 22 * lignes(o.texte || " ", 19)) };
    case "image": return { x: o.x, y: o.y, l: o.l, h: o.h + (o.legende ? 26 : 0) };
    case "source": return { x: o.x, y: o.y, l: 280, h: 64 + 20 * Math.min(6, lignes(o.citation || " ", 32)) };
    case "renvoi": return { x: o.x, y: o.y, l: 240, h: 52 };
    case "trace": {
      const xs = o.trait.points.map((p) => p.x), ys = o.trait.points.map((p) => p.y), m = o.trait.e;
      const x = Math.min(...xs) - m, y = Math.min(...ys) - m;
      return { x, y, l: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y };
    }
  }
}

/** Point du bord de la boîte `a` dans la direction du centre de `b` : là où s'accroche une flèche. */
export function ancrage(a: { x: number; y: number; l: number; h: number }, b: { x: number; y: number; l: number; h: number }): { x: number; y: number } {
  const ca = { x: a.x + a.l / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.l / 2, y: b.y + b.h / 2 };
  const dx = cb.x - ca.x, dy = cb.y - ca.y;
  if (!dx && !dy) return ca;
  const t = Math.min(dx ? (a.l / 2) / Math.abs(dx) : Infinity, dy ? (a.h / 2) / Math.abs(dy) : Infinity);
  return { x: ca.x + dx * t, y: ca.y + dy * t };
}

/** Segment d'une flèche, d'un bord à l'autre ; null si un bout manque. */
export function segmentFleche(p: Planche, f: Fleche): { x1: number; y1: number; x2: number; y2: number } | null {
  const a = p.objets.find((o) => o.id === f.de), b = p.objets.find((o) => o.id === f.vers);
  if (!a || !b) return null;
  const ba = boiteObjet(a), bb = boiteObjet(b);
  const d = ancrage(ba, bb), v = ancrage(bb, ba);
  return { x1: d.x, y1: d.y, x2: v.x, y2: v.y };
}

export function ajouterObjet(p: Planche, o: ObjetPlanche, maintenant: IsoDateTime): Planche {
  if (p.objets.length >= OBJETS_MAX) return p;
  const objet = o.type === "trace" ? { ...o, trait: { ...o.trait, points: simplifier(o.trait.points, 0.8) } } : o;
  return { ...p, objets: [...p.objets, objet], modifieLe: maintenant };
}

export function majObjet(p: Planche, id: Id, modif: (o: ObjetPlanche) => ObjetPlanche, maintenant: IsoDateTime): Planche {
  return { ...p, objets: p.objets.map((o) => (o.id === id ? modif(o) : o)), modifieLe: maintenant };
}

export function deplacerObjet(o: ObjetPlanche, dx: number, dy: number): ObjetPlanche {
  if (o.type === "trace") return { ...o, trait: { ...o.trait, points: o.trait.points.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })) } };
  return { ...o, x: o.x + dx, y: o.y + dy };
}

/** Supprimer un objet retire aussi ses flèches. */
export function retirerObjets(p: Planche, ids: readonly Id[], maintenant: IsoDateTime): Planche {
  const s = new Set(ids);
  return { ...p, objets: p.objets.filter((o) => !s.has(o.id)), fleches: p.fleches.filter((f) => !s.has(f.de) && !s.has(f.vers)), modifieLe: maintenant };
}

export function relier(p: Planche, de: Id, vers: Id, id: Id, maintenant: IsoDateTime): Planche {
  if (de === vers || p.fleches.some((f) => (f.de === de && f.vers === vers) || (f.de === vers && f.vers === de))) return p;
  return { ...p, fleches: [...p.fleches, { id, de, vers }], modifieLe: maintenant };
}

/** Boîte englobant tout : cadrage et export. */
export function bornesPlanche(p: Planche): { x: number; y: number; l: number; h: number } | null {
  if (!p.objets.length) return null;
  const bs = p.objets.map(boiteObjet);
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, l: Math.max(...bs.map((b) => b.x + b.l)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
}

export const cheminTrace = (o: ObjetPlanche & { type: "trace" }) => contour(o.trait);

const unLigne = (s: string) => s.replace(/\s+/g, " ").trim();
const libelle = (o: ObjetPlanche, titre: (c: { type: string; id: Id }) => string): string => {
  switch (o.type) {
    case "texte": case "postit": return unLigne(o.texte) || "(vide)";
    case "image": return `Image${o.legende ? ` : ${unLigne(o.legende)}` : ""}`;
    case "source": return `« ${unLigne(o.citation)} »${o.auteur ? ` — ${unLigne(o.auteur)}` : ""} (${o.url})`;
    case "renvoi": return `[[${titre(o.cible)}]]`;
    case "trace": return "Tracé";
  }
};

/** Export Markdown : les idées, les liens, les références ; ce qu'on peut relire sans la planche. */
export function plancheEnMarkdown(p: Planche, titreNote: string, titre: (c: { type: string; id: Id }) => string): string {
  const idees = p.objets.filter((o) => o.type === "texte" || o.type === "postit");
  const renvois = p.objets.filter((o) => o.type === "renvoi");
  const sources = p.objets.filter((o) => o.type === "source");
  const parId = new Map(p.objets.map((o) => [o.id, o]));
  const l: string[] = [`# Planche · ${titreNote}`, ""];
  if (idees.length) l.push("## Idées", "", ...idees.map((o) => `- ${libelle(o, titre)}`), "");
  if (p.fleches.length) l.push("## Liens", "", ...p.fleches.map((f) => `- ${libelle(parId.get(f.de)!, titre)} → ${libelle(parId.get(f.vers)!, titre)}`).filter((x) => !x.includes("undefined")), "");
  if (renvois.length) l.push("## Notes reliées", "", ...renvois.map((o) => `- ${libelle(o, titre)}`), "");
  if (sources.length) l.push("## Sources", "", ...sources.map((o) => `- ${libelle(o, titre)}`), "");
  const autres = p.objets.length - idees.length - renvois.length - sources.length;
  if (autres) l.push(`_${autres} image(s) ou tracé(s) non repris en texte._`, "");
  return l.join("\n");
}

/**
 * « Transformer en note » : textes et post-its deviennent une liste à ajouter à la note ; ceux qui commencent par
 * « [ ] », « à faire » ou « todo » sont proposés comme tâches (rien n'est créé sans validation).
 */
export function versNote(p: Planche): { liste: string; taches: string[] } {
  const items = p.objets
    .filter((o): o is Extract<ObjetPlanche, { type: "texte" | "postit" }> => o.type === "texte" || o.type === "postit")
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((o) => unLigne(o.texte)).filter(Boolean);
  const tache = /^(\[ ?\]|à faire\s*:?|a faire\s*:?|todo\s*:?)\s*/i;
  return {
    liste: items.filter((t) => !tache.test(t)).map((t) => `- ${t}`).join("\n"),
    taches: items.filter((t) => tache.test(t)).map((t) => t.replace(tache, "")).filter(Boolean),
  };
}

/** Ids des notes citées par des renvois : ils comptent comme liens de la note (rétroliens). */
export const renvoisDeNotes = (p: Planche): Id[] => [...new Set(p.objets.flatMap((o) => (o.type === "renvoi" && o.cible.type === "note" ? [o.cible.id] : [])))];

const nombre = (v: unknown) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1_000_000;
const chaine = (v: unknown, max: number) => typeof v === "string" && v.length <= max;

export function objetValide(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  if (!chaine(o.id, 64) || !nombre(o.x) || !nombre(o.y)) return false;
  switch (o.type) {
    case "texte": return chaine(o.texte, 5000) && nombre(o.l);
    case "postit": return chaine(o.texte, 1000) && Number.isInteger(o.teinte) && (o.teinte as number) >= 0 && (o.teinte as number) < TEINTES_POSTIT;
    case "image": return chaine(o.pieceId, 64) && nombre(o.l) && nombre(o.h) && (o.legende === undefined || chaine(o.legende, 300));
    case "source": return chaine(o.url, 500) && /^https?:\/\//.test(o.url as string) && chaine(o.citation, 2000) && (o.auteur === undefined || chaine(o.auteur, 200));
    case "renvoi": { const c = o.cible as Record<string, unknown> | undefined; return !!c && (c.type === "note" || c.type === "tache") && chaine(c.id, 64); }
    case "trace": { const t = o.trait as Record<string, unknown> | undefined; return !!t && Array.isArray(t.points) && t.points.length <= 5000 && t.points.every((q: { x: unknown; y: unknown; p: unknown }) => nombre(q.x) && nombre(q.y) && nombre(q.p)); }
    default: return false;
  }
}

export function plancheValide(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const p = x as Record<string, unknown>;
  return chaine(p.id, 64) && Array.isArray(p.objets) && p.objets.length <= OBJETS_MAX && p.objets.every(objetValide)
    && Array.isArray(p.fleches) && p.fleches.length <= 2000
    && p.fleches.every((f: Record<string, unknown>) => chaine(f.id, 64) && chaine(f.de, 64) && chaine(f.vers, 64))
    && typeof p.modifieLe === "string";
}
