/**
 * Archive de transfert « .grio » (J11, ADR 0009) : un fichier JSON (pas de zip, donc aucun
 * chemin à extraire), versionné, chiffré par défaut (Argon2id + XChaCha20-Poly1305).
 * Contient : cours, tâches, créneaux, notes, vues, journal de révision, alias, pierres tombales.
 * Ne contient JAMAIS : réglages de l'appareil, accès IA, thème.
 */
import { agendaValide } from "./agendas.js";
import { ecritureValide } from "./mots.js";
import { publicationValide } from "./publications.js";
import { plancheValide } from "./planche.js";
import { modeleValide } from "./semaineType.js";
import { siteValide } from "./sources.js";
import { identiteValide } from "./apparence.js";
import { argon2idAsync } from "@noble/hashes/argon2.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { COLLECTIONS, type Replique, type Tombe } from "./fusion.js";
import { abonnementValide } from "./abonnement.js";
import { ID_FICHIER } from "./coffre.js";

export const FORMAT_TRANSFERT = "grio-transfert";
export const VERSION_TRANSFERT = 1;
export const TAILLE_MAX_ARCHIVE = 200 * 1024 * 1024;
/** Paramètres OWASP 2025 pour Argon2id (supportables par un téléphone). */
const ARGON = { t: 2, m: 19 * 1024, p: 1, dkLen: 32 } as const;

interface Enveloppe {
  format: typeof FORMAT_TRANSFERT;
  version: number;
  appareil: string;
  creeLe: string;
  chiffrement?: { methode: "argon2id+xchacha20poly1305"; t: number; m: number; p: number; sel: string; nonce: string };
  donnees: string;
}

const enc = new TextEncoder(), dec = new TextDecoder();
const versB64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aleatoire = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export class ErreurTransfert extends Error {
  constructor(readonly raison: "format" | "version" | "mot_de_passe" | "taille" | "contenu", message: string) { super(message); }
}

export async function emballer(r: Replique, appareil: string, motDePasse?: string, maintenant = new Date()): Promise<string> {
  const json = JSON.stringify(r);
  const base: Omit<Enveloppe, "donnees"> = { format: FORMAT_TRANSFERT, version: VERSION_TRANSFERT, appareil, creeLe: maintenant.toISOString() };
  if (!motDePasse) return JSON.stringify({ ...base, donnees: json });
  const sel = aleatoire(16), nonce = aleatoire(24);
  const cle = await argon2idAsync(enc.encode(motDePasse), sel, { ...ARGON, asyncTick: 20 });
  const chiffre = xchacha20poly1305(cle, nonce, enc.encode(base.creeLe + appareil)).encrypt(enc.encode(json));
  return JSON.stringify({ ...base, chiffrement: { methode: "argon2id+xchacha20poly1305", t: ARGON.t, m: ARGON.m, p: ARGON.p, sel: versB64(sel), nonce: versB64(nonce) }, donnees: versB64(chiffre) });
}

function lireEnveloppe(texte: string): Enveloppe {
  if (texte.length > TAILLE_MAX_ARCHIVE) throw new ErreurTransfert("taille", "Archive trop volumineuse.");
  let e: Enveloppe;
  try { e = JSON.parse(texte) as Enveloppe; } catch { throw new ErreurTransfert("format", "Ce fichier n'est pas une archive Grio."); }
  if (!e || e.format !== FORMAT_TRANSFERT || typeof e.donnees !== "string") throw new ErreurTransfert("format", "Ce fichier n'est pas une archive Grio.");
  if (e.version !== VERSION_TRANSFERT) throw new ErreurTransfert("version", "Archive d'une autre version de Grio : mets Grio à jour sur les deux appareils.");
  return e;
}

export function infosArchive(texte: string): { chiffree: boolean; appareil: string; creeLe: string } {
  const e = lireEnveloppe(texte);
  return { chiffree: !!e.chiffrement, appareil: String(e.appareil ?? ""), creeLe: String(e.creeLe ?? "") };
}

export async function deballer(texte: string, motDePasse?: string): Promise<{ replique: Replique; appareil: string }> {
  const e = lireEnveloppe(texte);
  let json = e.donnees;
  if (e.chiffrement) {
    if (!motDePasse) throw new ErreurTransfert("mot_de_passe", "Cette archive est protégée par un mot de passe.");
    const c = e.chiffrement;
    if (c.methode !== "argon2id+xchacha20poly1305" || c.m > 256 * 1024 || c.t > 10 || c.p > 4) throw new ErreurTransfert("format", "Chiffrement inconnu.");
    const cle = await argon2idAsync(enc.encode(motDePasse), deB64(c.sel), { t: c.t, m: c.m, p: c.p, dkLen: 32, asyncTick: 20 });
    try { json = dec.decode(xchacha20poly1305(cle, deB64(c.nonce), enc.encode(e.creeLe + e.appareil)).decrypt(deB64(e.donnees))); }
    catch { throw new ErreurTransfert("mot_de_passe", "Mot de passe incorrect (ou archive abîmée)."); }
  }
  let brut: unknown;
  try { brut = JSON.parse(json); } catch { throw new ErreurTransfert("contenu", "Archive abîmée."); }
  return { replique: valider(brut), appareil: String(e.appareil) };
}

const objet = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const idSur = (x: unknown) => typeof x === "string" && x.length > 0 && x.length <= 120 && !/[\/\\\0]/.test(x);

/** Valide le schéma : toute anomalie refuse l'archive entière (rien n'est fusionné). */
export function valider(x: unknown): Replique {
  if (!objet(x)) throw new ErreurTransfert("contenu", "Archive abîmée.");
  const r = {} as Replique;
  for (const col of COLLECTIONS) {
    const liste = x[col] ?? [];
    if (!Array.isArray(liste) || liste.length > 100_000) throw new ErreurTransfert("contenu", `Archive abîmée (${col}).`);
    const ids = new Set<string>();
    for (const o of liste) {
      if (!objet(o) || !idSur(o.id) || ids.has(o.id as string)) throw new ErreurTransfert("contenu", `Archive abîmée (${col}).`);
      ids.add(o.id as string);
      if (col === "notes") {
        if (!ID_FICHIER.test(o.id as string) || typeof o.texte !== "string" || o.texte.length > 5 * 1024 * 1024 || typeof o.titre !== "string") throw new ErreurTransfert("contenu", "Archive abîmée (note invalide).");
      }
      if (col === "modeles" && !modeleValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (semaine type invalide).");
      if (col === "planches" && !plancheValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (planche invalide).");
      if (col === "publications" && !publicationValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (publication invalide).");
      if (col === "ecritures" && !ecritureValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (séance d'écriture invalide).");
      if (col === "agendas" && !agendaValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (agenda invalide).");
      if (col === "sites" && !siteValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (site invalide).");
      if (col === "abonnements" && !abonnementValide(o)) throw new ErreurTransfert("contenu", "Archive abîmée (abonnement invalide).");
      for (const k of ["hlc", "sync"]) if (o[k] !== undefined && typeof o[k] !== "string") throw new ErreurTransfert("contenu", "Archive abîmée.");
    }
    (r as unknown as Record<string, unknown>)[col] = liste;
  }
  const journal = x.journal ?? [];
  if (!Array.isArray(journal) || !journal.every((e) => objet(e) && idSur(e.id) && typeof e.carteId === "string" && typeof e.date === "string" && [1, 2, 3, 4].includes(e.note as number))) throw new ErreurTransfert("contenu", "Archive abîmée (journal).");
  r.journal = journal as Replique["journal"];
  const alias = x.alias ?? {};
  if (!objet(alias) || !Object.values(alias).every((v) => typeof v === "string")) throw new ErreurTransfert("contenu", "Archive abîmée (alias).");
  r.alias = alias as Replique["alias"];
  if (x.identite !== undefined) r.identite = identiteValide(x.identite);
  const tombes = x.tombes ?? [];
  if (!Array.isArray(tombes) || !tombes.every((t) => objet(t) && idSur(t.id) && typeof t.hlc === "string" && (COLLECTIONS as readonly string[]).includes(t.collection as string))) throw new ErreurTransfert("contenu", "Archive abîmée (suppressions).");
  r.tombes = tombes as Tombe[];
  return r;
}
