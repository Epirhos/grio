/**
 * Transfert entre appareils sans serveur (J11, ADR 0009).
 * - Chaque objet porte `hlc` (sa version) et `sync` (la dernière version que les deux côtés ont eue).
 * - Conflit seulement si les DEUX côtés ont modifié depuis leur version commune : on garde les deux.
 * - Suppression contre modification : la modification gagne.
 * - Journal de révision et alias : union (ajout seul) ; l'état FSRS se recalcule.
 * Propriétés testées : rejouer un import ne change rien ; l'ordre des imports ne change pas le contenu.
 */
import { empreinte, fusionnerJournaux, type Alias, type EntreeJournal } from "./cartes.js";
import { formater, recevoir, tic, type Horloge } from "./horloge.js";
import { fusionnerTexteEncre } from "./encre.js";
import { fusionnerIdentite, type Identite } from "./apparence.js";

/** `abonnements` : liens d'emploi du temps (ADR 0013), transférés seulement dans une archive chiffrée. */
export const COLLECTIONS = ["espaces", "taches", "creneaux", "notes", "vues", "abonnements", "sites", "modeles", "agendas", "ecritures", "publications", "planches"] as const;
export type Collection = (typeof COLLECTIONS)[number];

export interface Versionne { id: string; hlc?: string; sync?: string; titre?: string; nom?: string; texte?: string }

export interface Tombe {
  collection: Collection;
  id: string;
  /** Moment de la suppression. */
  hlc: string;
  /** Version supprimée et dernière version commune connue : seule une de celles-là peut être effacée chez l'autre. */
  version?: string;
  sync?: string;
}

export type Collections = { [K in Exclude<Collection, "abonnements" | "sites" | "modeles" | "agendas" | "ecritures" | "publications" | "planches">]: Versionne[] } & { ecritures?: Versionne[]; publications?: Versionne[]; planches?: Versionne[]; abonnements?: Versionne[]; sites?: Versionne[]; modeles?: Versionne[]; agendas?: Versionne[] };

export interface Replique extends Collections {
  journal: EntreeJournal[];
  alias: Alias;
  tombes: Tombe[];
  /** Identité visuelle de l'élève (ADR 0012). */
  identite?: Identite;
}

/** Tout sauf le texte, la date de modification et les versions. */
const horsTexte = ({ texte: _t, hlc: _h, sync: _s, modifieLe: _m, ...r }: Versionne & { modifieLe?: string }) => JSON.stringify(r);

const memeContenu = (a: Versionne, b: Versionne) => {
  const sans = ({ hlc: _h, sync: _s, ...r }: Versionne) => r;
  return JSON.stringify(sans(a)) === JSON.stringify(sans(b));
};

/**
 * Après une action locale : nouvelle version (`hlc`) pour chaque objet créé ou modifié,
 * pierre tombale pour chaque objet supprimé. Un objet inchangé (même référence) garde son hlc.
 */
export function horodater<T extends Collections & { tombes?: Tombe[] }>(avant: T, apres: T, horloge: Horloge, maintenant: number): { etat: T; horloge: Horloge } {
  let h = horloge;
  const res = { ...apres } as T;
  const tombes = [...(apres.tombes ?? [])];
  let change = false;
  for (const col of COLLECTIONS) {
    if (avant[col] === apres[col]) continue;
    const anciens = new Map((avant[col] ?? []).map((o) => [o.id, o]));
    const ids = new Set<string>();
    (res as Record<Collection, Versionne[]>)[col] = (apres[col] ?? []).map((o) => {
      ids.add(o.id);
      const a = anciens.get(o.id);
      if (a === o || (a && memeContenu(a, o))) return a ?? o;
      h = tic(h, maintenant); change = true;
      return { ...o, hlc: formater(h), ...(a?.sync ? { sync: a.sync } : {}) };
    });
    for (const a of avant[col] ?? []) {
      if (ids.has(a.id)) continue;
      h = tic(h, maintenant); change = true;
      tombes.push({ collection: col, id: a.id, hlc: formater(h), ...(a.hlc ? { version: a.hlc } : {}), ...(a.sync ? { sync: a.sync } : {}) });
    }
  }
  if (change) res.tombes = tombes;
  return { etat: change ? res : apres, horloge: h };
}

/** Donne une version aux objets qui n'en ont pas encore (données d'avant J11). */
export function versionnerTout<T extends Collections>(etat: T, horloge: Horloge, maintenant: number): { etat: T; horloge: Horloge } {
  let h = horloge;
  let change = false;
  const res = { ...etat };
  for (const col of COLLECTIONS) {
    if (!(etat[col] ?? []).some((o) => !o.hlc)) continue;
    change = true;
    (res as Record<Collection, Versionne[]>)[col] = (etat[col] ?? []).map((o) => { if (o.hlc) return o; h = tic(h, maintenant); return { ...o, hlc: formater(h) }; });
  }
  return { etat: change ? res : etat, horloge: h };
}

export interface Resume {
  ajoutes: number;
  modifies: number;
  supprimes: number;
  conflits: Array<{ collection: Collection; id: string; copie: string; titre: string }>;
  revisions: number;
}

const libelle = (o: Versionne) => o.titre?.trim() || o.nom || (o.texte ?? "").split("\n").find((l) => l.trim())?.slice(0, 60) || "Sans titre";
const plusRecent = (a?: string, b?: string) => (a ?? "") >= (b ?? "");
const DUREE_TOMBES = 90 * 86_400_000;

/** Copie d'un objet en conflit : id déterministe (même résultat quel que soit l'appareil qui fusionne). */
function copie(o: Versionne): Versionne {
  const { sync: _s, ...r } = o;
  const id = `${o.id.slice(0, 50)}-c${empreinte(o.hlc ?? "")}`;
  const suffixe = " (autre version)";
  if (o.titre !== undefined && o.titre.trim()) return { ...r, id, titre: o.titre.endsWith(suffixe) ? o.titre : o.titre + suffixe };
  if (o.nom !== undefined) return { ...r, id, nom: o.nom.endsWith(suffixe) ? o.nom : o.nom + suffixe };
  return { ...r, id, ...(o.titre !== undefined ? { titre: libelle(o) + suffixe } : {}) };
}

/** Fusionne une réplique reçue dans la réplique locale. Pure. */
export function fusionner(local: Replique, distant: Replique, horloge: Horloge, maintenant: number): { replique: Replique; horloge: Horloge; resume: Resume } {
  const resume: Resume = { ajoutes: 0, modifies: 0, supprimes: 0, conflits: [], revisions: 0 };
  let h = horloge;
  const tombes = new Map<string, Tombe>();
  const cle = (t: Pick<Tombe, "collection" | "id">) => `${t.collection}:${t.id}`;
  for (const t of [...local.tombes, ...distant.tombes]) {
    const k = cle(t), deja = tombes.get(k);
    if (!deja || t.hlc > deja.hlc) tombes.set(k, t);
    h = recevoir(h, t.hlc, maintenant);
  }
  const res = { ...local } as Replique;

  for (const col of COLLECTIONS) {
    const L = new Map((local[col] ?? []).map((o) => [o.id, o]));
    const R = new Map((distant[col] ?? []).map((o) => [o.id, o]));
    const sortie = new Map<string, Versionne>();
    const ids = [...new Set([...L.keys(), ...R.keys()])].sort();
    for (const id of ids) {
      const l = L.get(id), r = R.get(id);
      h = recevoir(h, r?.hlc, maintenant);
      const tombe = tombes.get(cle({ collection: col, id }));
      // Effacé de l'autre côté : seulement si notre version est celle qu'il connaissait.
      const efface = (o: Versionne) => !!tombe && (o.hlc === undefined || o.hlc === tombe.version || o.hlc === tombe.sync || o.hlc < tombe.hlc && o.hlc === o.sync);
      if (l && !r) { if (efface(l)) { if (tombe && local.tombes.every((t) => cle(t) !== cle(tombe))) resume.supprimes++; continue; } sortie.set(id, l); continue; }
      if (r && !l) { if (efface(r)) continue; sortie.set(id, r.hlc ? { ...r, sync: r.hlc } : r); resume.ajoutes++; continue; } // désormais commun
      if (!l || !r) continue;
      if (l.hlc === r.hlc) { sortie.set(id, l.hlc ? { ...l, sync: l.hlc } : l); continue; }
      const commun = l.sync !== undefined && l.sync === r.sync ? l.sync : undefined;
      if (r.hlc === l.sync || (commun !== undefined && r.hlc === commun)) { sortie.set(id, l); continue; } // seul le local a changé
      if (l.hlc === r.sync || (commun !== undefined && l.hlc === commun)) { sortie.set(id, { ...r, ...(r.hlc ? { sync: r.hlc } : {}) }); resume.modifies++; continue; } // seul le distant a changé
      if (memeContenu(l, r)) { const g = plusRecent(l.hlc, r.hlc) ? l : r; sortie.set(id, g.hlc ? { ...g, sync: g.hlc } : g); continue; }
      // Note dont seule l'encre a changé des deux côtés : union des traits, sans copie (ADR 0011).
      if (col === "notes" && typeof l.texte === "string" && typeof r.texte === "string" && horsTexte(l) === horsTexte(r)) {
        const texte = fusionnerTexteEncre(l.texte, r.texte);
        if (texte !== null) {
          h = tic(h, maintenant);
          sortie.set(id, { ...(plusRecent(l.hlc, r.hlc) ? l : r), texte, hlc: formater(h), ...(r.hlc ? { sync: r.hlc } : {}) });
          resume.modifies++;
          continue;
        }
      }
      // Les deux ont changé : la version la plus récente garde l'id, l'autre devient une copie.
      const [g, p] = plusRecent(l.hlc, r.hlc) ? [l, r] : [r, l];
      const c = copie(p);
      sortie.set(id, g);
      if (!L.has(c.id) || !memeContenu(L.get(c.id)!, c)) sortie.set(c.id, c);
      resume.conflits.push({ collection: col, id, copie: c.id, titre: libelle(g) });
    }
    // Les copies déjà présentes localement restent (elles sont dans L).
    res[col] = [...sortie.values()];
  }

  const avant = local.journal.length;
  res.journal = fusionnerJournaux(local.journal, distant.journal);
  resume.revisions = res.journal.length - avant;
  res.alias = { ...distant.alias, ...local.alias };
  const identite = fusionnerIdentite(local.identite, distant.identite);
  if (identite) res.identite = identite;
  const limite = maintenant - DUREE_TOMBES;
  res.tombes = [...tombes.values()].filter((t) => parseInt(t.hlc.split("-")[0] ?? "0", 36) >= limite).sort((a, b) => cle(a).localeCompare(cle(b)));
  return { replique: res, horloge: h, resume };
}
