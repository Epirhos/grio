/**
 * Ce que l'assistant a le droit de voir, et rien d'autre (pur, testable).
 * - Notes privées et cours non autorisés : invisibles partout (recherche, liens, rétroliens,
 *   tâches, créneaux, cartes). Un lien vers une note invisible devient « note non partagée ».
 * - Un créneau d'un cours non autorisé reste compté comme « occupé » (le temps libre reste juste)
 *   mais sans titre ni cours.
 */
import {
  sansEncre, passagesPertinents,
  IndexNotes, avancement, cartesDe, enfantsTries, entrelacer, etatsDepuisJournal, fileDuJour, titreDeNote,
  JOURNEES_PAR_DEFAUT, type Alias, type Creneau, type EntreeJournal, type Espace, type NoteCoffre, type Tache,
} from "@grio/core";
import { PLAFOND_NOTE } from "./enveloppe.js";
import type { ReglagesIA } from "./reglages.js";

export interface EtatCoffre {
  espaces?: Espace[];
  taches?: Tache[];
  creneaux?: Creneau[];
  preferences?: { journees?: Array<{ debut: number; fin: number } | null>; pause?: { debut: number; fin: number } };
  journal?: EntreeJournal[];
  alias?: Alias;
  nouvellesParJour?: number;
}

const NON_PARTAGEE = "note non partagée";
const JOUR = 86_400_000;

export class VueIA {
  readonly notes: NoteCoffre[];
  readonly index: IndexNotes;
  private readonly espaces: Map<string, Espace>;
  private readonly taches: Tache[];

  constructor(readonly etat: EtatCoffre, toutesNotes: readonly NoteCoffre[], readonly reglages: ReglagesIA, readonly maintenant: Date) {
    this.espaces = new Map((etat.espaces ?? []).filter((e) => this.coursOk(e.id)).map((e) => [e.id, e]));
    this.notes = toutesNotes.filter((n) => !n.privee && this.coursOk(n.espaceId));
    this.index = new IndexNotes().maj(this.notes);
    const toutes = etat.taches ?? [];
    const parId = new Map(toutes.map((t) => [t.id, t]));
    const racineDe = (t: Tache) => { let r = t; const vus = new Set<string>(); while (r.parentId && parId.has(r.parentId) && !vus.has(r.id)) { vus.add(r.id); r = parId.get(r.parentId)!; } return r; };
    this.taches = toutes.filter((t) => this.coursOk(racineDe(t).espaceId));
  }

  /** Un élément sans cours (« À ranger ») n'est visible que si tous les cours sont autorisés. */
  coursOk(espaceId: string | undefined): boolean {
    if (this.reglages.cours === "tous") return true;
    return espaceId !== undefined && this.reglages.cours.includes(espaceId);
  }

  nomCours(id: string | undefined) { return id ? this.espaces.get(id)?.nom ?? null : null; }

  /** Retrouve un cours par id ou par nom (insensible à la casse). */
  cours(c: string | undefined): string | undefined | null {
    if (c === undefined) return undefined;
    const n = c.trim().toLowerCase();
    for (const e of this.espaces.values()) if (e.id === c || e.nom.toLowerCase() === n) return e.id;
    return null;
  }

  noteVisible(id: string) { return this.notes.find((n) => n.id === id); }

  /** Remplace les liens vers une note invisible (le texte affiché pourrait trahir son titre). */
  texteSur(n: NoteCoffre): string {
    // Encre : jamais les traits, seulement « [écriture manuscrite : légende] » (donnée de l'élève, dans l'enveloppe).
    let texte = sansEncre(n.texte).replace(/\[\[([^\[\]|\n]{1,200})(?:\|([^\[\]\n]{1,200}))?\]\]/g, (tout, cible: string) => {
      const id = this.index.resoudre(cible);
      return id ? `[[${this.index.titre(id)}]]` : `[[${NON_PARTAGEE}]]`;
    });
    if (texte.length > PLAFOND_NOTE) texte = texte.slice(0, PLAFOND_NOTE) + "\n\n(… note tronquée)";
    return texte;
  }

  lister_cours() {
    return [...this.espaces.values()].map((e) => ({
      id: e.id, nom: e.nom, genre: e.type === "matiere" ? "cours" : "activité",
      notes: this.notes.filter((n) => n.espaceId === e.id).length,
      tachesOuvertes: this.taches.filter((t) => !t.parentId && t.espaceId === e.id && t.etat !== "fait" && t.etat !== "abandonne").length,
    }));
  }

  chercher_notes(requete: string, cours?: string, limite = 10) {
    const c = this.cours(cours);
    if (c === null) return { erreur: `Cours inconnu ou non partagé : ${cours}` };
    const res = this.index.chercher(requete, 200)
      .filter((r) => c === undefined || this.noteVisible(r.id)?.espaceId === c)
      .slice(0, Math.min(20, Math.max(1, limite)));
    return res.map((r) => {
      const n = this.noteVisible(r.id)!;
      return { id: n.id, titre: titreDeNote(n), cours: this.nomCours(n.espaceId), modifie: n.modifieLe, extrait: r.extrait };
    });
  }

  /**
   * Une note courte arrive entière ; une note longue, seulement les passages utiles à la question, dans le budget
   * de tokens, avec son sommaire (J39). L'assistant peut redemander avec une autre question ou un budget plus grand.
   */
  lire_note(id: string, question?: string, budget = 3000) {
    const n = this.noteVisible(id);
    if (!n) return { erreur: "Note introuvable ou non partagée." };
    const sel = passagesPertinents(this.texteSur(n), question, budget);
    return {
      id: n.id, titre: titreDeNote(n), cours: this.nomCours(n.espaceId), modifie: n.modifieLe,
      ...(sel.complet ? { texte: sel.passages[0]?.texte ?? "" } : {
        sommaire: sel.sommaire,
        passages: sel.passages.map((p) => (p.titre ? { section: p.titre, texte: p.texte } : { texte: p.texte })),
        partiel: `${sel.omis} passage(s) non envoyé(s) : préciser la question ou augmenter le budget pour en voir d'autres.`,
      }),
      liens: this.index.sortants(n.id).map((s) => (s.cible ? { id: s.cible, titre: s.affiche } : { titre: NON_PARTAGEE })),
      retroliens: this.index.retroliens(n.id).map((r) => ({ id: r.source, titre: this.index.titre(r.source), contexte: r.contexte })),
    };
  }

  lister_taches(o: { etat?: "ouvertes" | "faites" | "toutes"; cours?: string; echeanceAvant?: string } = {}) {
    const c = this.cours(o.cours);
    if (c === null) return { erreur: `Cours inconnu ou non partagé : ${o.cours}` };
    const etat = o.etat ?? "ouvertes";
    const visibles = new Map(this.taches.map((t) => [t.id, t]));
    const maintenant = this.maintenant.toISOString();
    const planifie = (id: string) => (this.etat.creneaux ?? [])
      .filter((cr) => cr.tacheId === id && cr.fin > maintenant)
      .reduce((s, cr) => s + (Date.parse(cr.fin) - Date.parse(cr.debut)) / 60000, 0);
    const forme = (t: Tache): Record<string, unknown> => {
      const av = avancement(this.taches, t.id);
      const etapes = enfantsTries(this.taches, t.id);
      return {
        id: t.id, titre: t.titre, etat: t.etat,
        ...(t.parentId ? {} : { cours: this.nomCours(t.espaceId), echeance: t.echeance ?? null, dureeEstimeeMin: t.dureeEstimee ?? null, planifieAVenirMin: Math.round(planifie(t.id)) }),
        ...(av ? { avancement: `${av.faites}/${av.total}` } : {}),
        ...(t.dependances.length ? { enAttenteDe: t.dependances.map((d) => { const x = visibles.get(d); return x ? { id: x.id, titre: x.titre, faite: x.etat === "fait" } : { titre: "tâche non partagée" }; }) } : {}),
        ...(etapes.length ? { etapes: etapes.map(forme) } : {}),
      };
    };
    return this.taches
      .filter((t) => !t.parentId)
      .filter((t) => etat === "toutes" || (etat === "faites" ? t.etat === "fait" : t.etat !== "fait" && t.etat !== "abandonne"))
      .filter((t) => c === undefined || t.espaceId === c)
      .filter((t) => !o.echeanceAvant || (t.echeance !== undefined && t.echeance <= o.echeanceAvant))
      .sort((a, b) => (a.echeance ?? "9").localeCompare(b.echeance ?? "9"))
      .map(forme);
  }

  emploi_du_temps(debut: string, fin: string) {
    const d0 = new Date(debut), d1 = new Date(fin);
    if (Number.isNaN(d0.getTime()) || Number.isNaN(d1.getTime()) || d1 <= d0) return { erreur: "Période invalide (dates ISO, fin après début)." };
    if (d1.getTime() - d0.getTime() > 14 * JOUR) return { erreur: "Période limitée à 14 jours." };
    const dans = (Array.from(this.etat.creneaux ?? [])).filter((c) => Date.parse(c.fin) > d0.getTime() && Date.parse(c.debut) < d1.getTime())
      .sort((a, b) => a.debut.localeCompare(b.debut));
    const creneaux = dans.map((c) => this.coursOk(c.espaceId)
      ? { debut: c.debut, fin: c.fin, titre: c.titre, type: c.type, cours: this.nomCours(c.espaceId) }
      : { debut: c.debut, fin: c.fin, titre: "occupé" });
    const journees = this.etat.preferences?.journees ?? JOURNEES_PAR_DEFAUT;
    const pause = this.etat.preferences?.pause;
    const libre: Array<{ jour: string; plages: Array<{ debut: string; fin: string }> }> = [];
    const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    for (let j = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()); j < d1; j.setDate(j.getDate() + 1)) {
      const jr = journees[j.getDay()];
      const cle = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, "0")}-${String(j.getDate()).padStart(2, "0")}`;
      if (!jr) { libre.push({ jour: cle, plages: [] }); continue; }
      const minutes = (iso: string) => { const x = new Date(iso); return (x.getTime() - j.getTime()) / 60000; };
      const occupe: Array<[number, number]> = dans.map((c) => [minutes(c.debut), minutes(c.fin)]);
      if (pause) occupe.push([pause.debut, pause.fin]);
      // Pas de temps libre dans le passé.
      const debutJour = Math.max(jr.debut, cle === this.cleJour(this.maintenant) ? Math.ceil(minutes(this.maintenant.toISOString()) / 15) * 15 : jr.debut);
      let plages: Array<[number, number]> = [[debutJour, jr.fin]];
      for (const [a, b] of occupe) {
        plages = plages.flatMap(([x, y]): Array<[number, number]> => (b <= x || a >= y ? [[x, y]] : [[x, Math.max(x, a)], [Math.min(y, b), y]]))
          .filter(([p, q]) => q - p >= 15);
      }
      if (j < new Date(this.maintenant.getFullYear(), this.maintenant.getMonth(), this.maintenant.getDate())) plages = [];
      libre.push({ jour: cle, plages: plages.map(([a, b]) => ({ debut: hm(a), fin: hm(b) })) });
    }
    return { creneaux, tempsLibre: libre };
  }

  private cleJour(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

  private cartes() {
    return [...this.notes].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
      .flatMap((n) => cartesDe(n).map((c) => ({ ...c, espaceId: n.espaceId })));
  }

  /** Cartes dues, SANS les réponses : l'assistant interroge, il ne récite pas. */
  revisions_du_jour() {
    const cartes = this.cartes();
    const etats = etatsDepuisJournal(this.etat.journal ?? [], this.etat.alias ?? {});
    const f = fileDuJour(cartes, etats, { maintenant: this.maintenant.toISOString(), nouvellesParJour: this.etat.nouvellesParJour ?? 10 });
    const file = entrelacer([...f.dues, ...f.nouvelles], (c) => c.espaceId ?? "");
    const parCours = new Map<string, number>();
    for (const c of file) { const k = this.nomCours(c.espaceId) ?? "À ranger"; parCours.set(k, (parCours.get(k) ?? 0) + 1); }
    return {
      total: file.length,
      parCours: [...parCours].map(([cours, n]) => ({ cours, n })),
      cartes: file.slice(0, 50).map((c) => ({ carteId: c.id, question: c.question, cours: this.nomCours(c.espaceId), nouvelle: !etats[c.id] })),
      consigne: "Pose les questions une par une et laisse l'élève répondre avant de révéler la réponse (outil reveler_reponse). Les résultats se notent dans Grio.",
    };
  }

  reveler_reponse(carteId: string) {
    const noteId = carteId.split(":")[0] ?? "";
    const n = this.noteVisible(noteId);
    const c = n && cartesDe(n).find((x) => x.id === carteId);
    if (!c) return { erreur: "Carte introuvable ou non partagée." };
    return { question: c.question, reponse: c.reponse || "(pas encore de réponse écrite)" };
  }
}

/** Ids touchés par une réponse, pour le journal d'accès. */
export function idsDe(r: unknown): string[] {
  const ids = new Set<string>();
  const visiter = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(visiter);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if ((k === "id" || k === "carteId") && typeof v === "string") ids.add(v); else visiter(v); }
  };
  visiter(r);
  return [...ids].slice(0, 100);
}
