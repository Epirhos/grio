/**
 * « Partager vers Grio » (J36, ADR 0033) : texte reçu d'une autre appli (lien, passage, message) → Markdown neutre.
 * Contenu tiers : une ligne par paragraphe, aucune syntaxe active (carte, formule, lien de note, HTML), lien http(s) seul.
 */
import { neutraliser } from "./lecture.js";

export const PARTAGE_MAX = 20_000;

export interface PartageRecu { texte: string; sujet?: string }
export interface PartageLu { titre: string; markdown: string; lien?: string; extrait: string; tronque: boolean }

const URL_RE = /https?:\/\/[^\s<>"'`]+/i;

function lienPropre(brut: string): string | undefined {
  const s = brut.replace(/[).,;:!?»]+$/, "");
  try { const u = new URL(s); if ((u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password && s.length <= 2048) return u.toString(); } catch { /* rien */ }
  return undefined;
}

const dateFr = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };

export function lirePartage(p: PartageRecu, recuLe: string): PartageLu | null {
  const tronque = (p.texte ?? "").length > PARTAGE_MAX;
  const texte = (p.texte ?? "").slice(0, PARTAGE_MAX).replace(/\r\n?/g, "\n");
  const sujet = neutraliser((p.sujet ?? "").slice(0, 300)).replace(/\\/g, "");
  if (!texte.trim() && !sujet) return null;
  const m = URL_RE.exec(texte);
  const lien = m ? lienPropre(m[0]) : undefined;
  // Le lien sort du texte ; un titre partagé seul sur sa ligne (« Titre\nhttps://… ») devient le titre de la source.
  const reste = (lien && m ? texte.slice(0, m.index) + texte.slice(m.index + m[0].length) : texte).trim();
  const paragraphes = reste.split(/\n\s*\n|\n/).map(neutraliser).filter(Boolean);
  const titreLien = sujet || (lien && paragraphes.length === 1 && paragraphes[0]!.length <= 160 ? paragraphes.shift()!.replace(/\\/g, "") : "");
  const hote = lien ? new URL(lien).hostname.replace(/^www\./, "") : "";
  const lignes: string[] = [];
  if (lien) lignes.push(`> Source : [${neutraliser(titreLien || hote)}](<${lien.replace(/[<>\s]/g, encodeURIComponent)}>) — partagé le ${dateFr(recuLe)}`, "");
  for (const x of paragraphes) lignes.push(x, "");
  if (tronque) lignes.push("*Texte long : seul le début a été gardé.*");
  const titre = (titreLien || (paragraphes[0] ?? "").replace(/\\/g, "") || hote || "Partage").slice(0, 80);
  const extrait = (paragraphes.join(" ") || titreLien || hote).replace(/\\/g, "").slice(0, 140);
  return { titre, markdown: `${lignes.join("\n").trim()}\n`, ...(lien ? { lien } : {}), extrait, tronque };
}
