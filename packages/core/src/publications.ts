/**
 * Publications (A3, J41, ADR 0038) : calendrier de contenu d'une activité, de l'idée à la publication, un rang par
 * compte. Activé par activité ; sans activation, aucun vocabulaire de publication n'apparaît. Aucune connexion à un
 * réseau social : titres, dates, comptes en texte libre, lien inerte.
 */
import type { Id, IsoDateTime } from "./model.js";

export const ETAPES = ["idee", "preparation", "prete", "publiee"] as const;
export type Etape = (typeof ETAPES)[number];
export const NOM_ETAPE: Record<Etape, string> = { idee: "Idée", preparation: "En préparation", prete: "Prête", publiee: "Publiée" };

export const TYPES_PUBLICATION = ["image", "video", "texte", "podcast", "article"] as const;
export type TypePublication = (typeof TYPES_PUBLICATION)[number];
export const NOM_TYPE: Record<TypePublication, string> = { image: "Image", video: "Vidéo", texte: "Texte", podcast: "Podcast", article: "Article" };

export interface Publication {
  id: Id;
  espaceId: Id;
  titre: string;
  etape: Etape;
  /** Compte en texte libre (« Insta asso », « TikTok ») : un rang par compte. */
  compte?: string;
  type?: TypePublication;
  /** Date prévue « AAAA-MM-JJ », facultative : jamais de pression. */
  prevueLe?: string;
  /** Rempli au passage en « Publiée », retiré si on revient en arrière. */
  publieeLe?: IsoDateTime;
  /** Lien vers la publication, gardé en texte : jamais ouvert ni prévisualisé automatiquement. */
  lien?: string;
  /** Note de brouillon. */
  noteId?: Id;
  creeLe: IsoDateTime;
  hlc?: string;
  sync?: string;
}

/** Change d'étape (on peut en sauter) ; la date de publication suit. */
export function versEtape(p: Publication, etape: Etape, maintenant: IsoDateTime): Publication {
  const { publieeLe: _p, ...reste } = p;
  return etape === "publiee" ? { ...reste, etape, publieeLe: p.publieeLe ?? maintenant } : { ...reste, etape };
}

export const etapeSuivante = (e: Etape): Etape | null => ETAPES[ETAPES.indexOf(e) + 1] ?? null;

/** Rangs : un par compte, dans l'ordre de première apparition ; « Sans compte » en dernier s'il y en a. */
export function rangsParCompte(pubs: readonly Publication[]): { compte: string | null; publications: Publication[] }[] {
  const ordre: (string | null)[] = [];
  for (const p of pubs) { const c = p.compte?.trim() || null; if (!ordre.includes(c)) ordre.push(c); }
  ordre.sort((a, b) => (a === null ? 1 : b === null ? -1 : 0));
  return ordre.map((c) => ({ compte: c, publications: pubs.filter((p) => (p.compte?.trim() || null) === c) }));
}

/** Jour du Planning où montrer le repère : publiée → le jour de publication, sinon la date prévue. */
export function jourDuRepere(p: Publication, jourLocal: (iso: IsoDateTime) => string): string | null {
  if (p.etape === "publiee" && p.publieeLe) return jourLocal(p.publieeLe);
  return p.prevueLe ?? null;
}

export function publieesDans(pubs: readonly Publication[], espaceId: Id, dans: (iso: IsoDateTime) => boolean): number {
  return pubs.filter((p) => p.espaceId === espaceId && p.etape === "publiee" && p.publieeLe && dans(p.publieeLe)).length;
}

/** Lien gardé seulement s'il est http(s) et raisonnable ; sinon rien (pas d'adresse locale ni de script). */
export function lienPublication(brut: string): string | undefined {
  const t = brut.trim();
  if (!t || t.length > 500) return undefined;
  try { const u = new URL(t); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : undefined; } catch { return undefined; }
}

export function publicationValide(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  const texte = (v: unknown, max: number) => v === undefined || (typeof v === "string" && v.length <= max);
  return typeof o.id === "string" && typeof o.espaceId === "string" && typeof o.titre === "string" && o.titre.length <= 300
    && (ETAPES as readonly string[]).includes(o.etape as string)
    && (o.type === undefined || (TYPES_PUBLICATION as readonly string[]).includes(o.type as string))
    && texte(o.compte, 80) && texte(o.noteId, 64) && typeof o.creeLe === "string"
    && (o.prevueLe === undefined || (typeof o.prevueLe === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.prevueLe)))
    && (o.publieeLe === undefined || (typeof o.publieeLe === "string" && !Number.isNaN(Date.parse(o.publieeLe))))
    && (o.lien === undefined || (typeof o.lien === "string" && lienPublication(o.lien) === o.lien));
}
