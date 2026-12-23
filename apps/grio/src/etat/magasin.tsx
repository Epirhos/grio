import { appliquer, cartesDe, horodater, rapprocher } from "@grio/core";
/**
 * État de l'app : un réducteur React. La sauvegarde passe par `stockage.ts`
 * (coffre local dans l'app, localStorage dans un navigateur), 400 ms après
 * la dernière modification, et immédiatement quand la fenêtre se ferme.
 */
import { AFFICHAGE_PAR_DEFAUT, IDENTITE_PAR_DEFAUT, affichageValide, identiteValide } from "@grio/core";
import { appliquer as appliquerApparence } from "./apparence";
import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { etatVide } from "../donnees/demo";
import { charger, enregistrer } from "./stockage";
import { rangerDocuments, rangerPieces } from "../pieces/pieces";
import type { Action, Etat } from "./types";

/** Toute action locale horodate ce qu'elle change (transfert entre appareils, ADR 0009). */
function reduireVersionne(etat: Etat, action: Action): Etat {
  if (action.type === "remplacer_etat") return action.etat;
  const apres = reduire(etat, action);
  if (apres === etat || !etat.appareil) return apres;
  const r = horodater(etat, apres, etat.appareil.horloge, Date.now());
  return r.horloge === etat.appareil.horloge ? r.etat : { ...r.etat, appareil: { ...etat.appareil, horloge: r.horloge } };
}

function reduire(etat: Etat, action: Action): Etat {
  switch (action.type) {
    case "changer_creneaux":
      return { ...etat, creneaux: appliquer(etat.creneaux, action.changement) };
    case "ajouter_creneaux":
      return { ...etat, creneaux: [...etat.creneaux, ...action.creneaux] };
    case "maj_creneaux": {
      const parId = new Map(action.creneaux.map((c) => [c.id, c]));
      return { ...etat, creneaux: etat.creneaux.map((c) => parId.get(c.id) ?? c) };
    }
    case "supprimer_creneau":
      return { ...etat, creneaux: etat.creneaux.filter((c) => c.id !== action.id) };
    case "importer_creneaux":
      return {
        ...etat,
        espaces: [...etat.espaces, ...action.espaces],
        creneaux: [...etat.creneaux.filter((c) => c.sourceId !== action.sourceId), ...action.creneaux],
      };
    case "abonner":
      return {
        ...etat,
        abonnements: [...(etat.abonnements ?? []).filter((a) => a.id !== action.abonnement.id), action.abonnement],
        espaces: [...etat.espaces, ...action.espaces],
        creneaux: [...etat.creneaux.filter((c) => c.sourceId !== action.abonnement.id), ...action.creneaux],
      };
    case "epingler_site":
      return { ...etat, sites: [...(etat.sites ?? []).filter((s) => s.id !== action.site.id), action.site] };
    case "retirer_site":
      return { ...etat, sites: (etat.sites ?? []).filter((s) => s.id !== action.id) };
    case "publication_maj": {
      const liste = etat.publications ?? [];
      const existe = liste.some((p) => p.id === action.publication.id);
      return { ...etat, publications: existe ? liste.map((p) => (p.id === action.publication.id ? action.publication : p)) : [...liste, action.publication] };
    }
    case "planche_maj": {
      const liste = etat.planches ?? [];
      return { ...etat, planches: liste.some((p) => p.id === action.planche.id) ? liste.map((p) => (p.id === action.planche.id ? action.planche : p)) : [...liste, action.planche] };
    }
    case "publication_supprimer":
      return { ...etat, publications: (etat.publications ?? []).filter((p) => p.id !== action.id) };
    case "ecriture_ajouter":
      return { ...etat, ecritures: [...(etat.ecritures ?? []), action.seance] };
    case "regler_agenda":
      return { ...etat, agendas: [...(etat.agendas ?? []).filter((a) => a.id !== action.agenda.id), action.agenda] };
    case "retirer_agenda":
      // Efface les créneaux de l'agenda (et son lien) ; l'interface propose « Annuler ».
      return {
        ...etat,
        creneaux: etat.creneaux.filter((c) => (c.sourceId || "manuel") !== action.id),
        abonnements: (etat.abonnements ?? []).filter((a) => a.id !== action.id),
        agendas: (etat.agendas ?? []).filter((a) => a.id !== action.id),
      };
    case "oublier_abonnement":
      // Le lien est effacé ; les cours déjà importés restent (ils deviennent un import figé).
      return { ...etat, abonnements: (etat.abonnements ?? []).filter((a) => a.id !== action.id) };
    case "enregistrer_modele":
      return { ...etat, modeles: [...(etat.modeles ?? []).filter((m) => m.id !== action.modele.id), action.modele] };
    case "supprimer_modele":
      return { ...etat, modeles: (etat.modeles ?? []).filter((m) => m.id !== action.id) };
    case "modele_applique":
      return { ...etat, dernierModele: { id: action.id, lundi: action.lundi } };
    case "creer_espace":
      return { ...etat, espaces: [...etat.espaces, action.espace] };
    case "maj_espace":
      return { ...etat, espaces: etat.espaces.map((e) => (e.id === action.id ? { ...e, ...action.modif } : e)) };
    case "remplacer_espace":
      return { ...etat, espaces: etat.espaces.map((e) => (e.id === action.espace.id ? action.espace : e)) };
    case "supprimer_espace":
      // Seulement pour un espace vide (vérifié par l'interface) ; on nettoie aussi les vues.
      return {
        ...etat,
        // Ses sous-activités remontent au premier niveau (rien n'est perdu).
        espaces: etat.espaces.filter((e) => e.id !== action.id).map((e) => (e.parentId === action.id ? (({ parentId: _p, ...r }) => r)(e) : e)),
        vues: etat.vues.map((v) => ({ ...v, espaceIds: v.espaceIds.filter((x) => x !== action.id) })),
      };
    case "creer_tache":
      return { ...etat, taches: [action.tache, ...etat.taches] };
    case "etat_tache":
      // « Fait » est daté pour la revue de la semaine ; décocher efface la date.
      return { ...etat, taches: etat.taches.map((t) => {
        if (t.id !== action.id) return t;
        const { faiteLe: _f, ...reste } = t;
        return action.etat === "fait" ? { ...reste, etat: action.etat, faiteLe: new Date().toISOString() } : { ...reste, etat: action.etat };
      }) };
    case "maj_tache":
      return {
        ...etat,
        taches: etat.taches.map((t) => {
          if (t.id !== action.id) return t;
          const n: Record<string, unknown> = { ...t };
          for (const [k, v] of Object.entries(action.champs)) { if (v === null || v === undefined) delete n[k]; else n[k] = v; }
          return n as unknown as typeof t;
        }),
      };
    case "remplacer_taches":
      return { ...etat, taches: action.taches, creneaux: action.creneaux };
    case "preferences":
      return { ...etat, preferences: action.preferences };
    case "creer_vue":
      return { ...etat, vues: [...etat.vues, action.vue] };
    case "supprimer_vue":
      return { ...etat, vues: etat.vues.filter((v) => v.id !== action.id) };
    case "creer_note":
      return { ...etat, notes: [action.note, ...etat.notes] };
    case "supprimer_note":
      return { ...etat, notes: etat.notes.filter((n) => n.id !== action.id) };
    case "ranger_note":
      return {
        ...etat,
        notes: etat.notes.map((n) => {
          if (n.id !== action.id) return n;
          const { espaceId: _ancien, propose: _p, ...reste } = n;
          return action.espaceId ? { ...reste, espaceId: action.espaceId } : reste;
        }),
      };
    case "titre_auto":
      return { ...etat, notes: etat.notes.map((n) => (n.id === action.id ? { ...n, titre: action.titre.slice(0, 120), titreAuto: true, modifieLe: new Date().toISOString() } : n)) };
    case "maj_note": {
      const notes = etat.notes.map((n) =>
        n.id === action.id
          ? (() => {
            const m = { ...n, titre: action.titre ?? n.titre, texte: action.texte ?? n.texte, modifieLe: new Date().toISOString() };
            // L'élève écrit son titre : Grio ne le recalculera plus.
            if (action.titre !== undefined) delete m.titreAuto;
            return m;
          })()
          : n,
      );
      // Question retouchée : son historique de révision la suit (alias).
      const note = notes.find((n) => n.id === action.id);
      const journal = (etat.journal ?? []).filter((e) => e.noteId === action.id);
      const ajouts = note && action.texte !== undefined && journal.length ? rapprocher(cartesDe(note), journal, etat.alias ?? {}) : {};
      return { ...etat, notes, ...(Object.keys(ajouts).length ? { alias: { ...etat.alias, ...ajouts } } : {}) };
    }
    case "note_privee":
      return { ...etat, notes: etat.notes.map((n) => {
        if (n.id !== action.id) return n;
        const { privee: _p, ...reste } = n;
        return action.privee ? { ...reste, privee: true } : reste;
      }) };
    case "reglages_ia":
      return { ...etat, ia: action.ia };
    case "remplacer_etat":
      return action.etat;
    case "reviser_carte":
      return { ...etat, journal: [...(etat.journal ?? []), action.entree] };
    case "nouvelles_par_jour":
      return { ...etat, nouvellesParJour: action.valeur };
    case "focus_demarrer":
      return { ...etat, focus: action.focus };
    case "focus_terminer": {
      const f = etat.focus;
      if (!f) return etat;
      const { focus: _, ...reste } = etat;
      const passees = Math.max(0, Math.min(f.minutes, Math.round((Date.parse(action.maintenant) - Date.parse(f.debut)) / 60000)));
      if (!f.tacheId || passees < 1) return reste;
      return { ...reste, taches: etat.taches.map((t) => t.id === f.tacheId ? { ...t, dureeReelle: (t.dureeReelle ?? 0) + passees } : t) };
    }
    case "parquer":
      return { ...etat, parking: [...(etat.parking ?? []), action.idee] };
    case "retirer_idee":
      return { ...etat, parking: (etat.parking ?? []).filter((i) => i.id !== action.id) };
    case "lexique_masque": {
      const m = new Set(etat.lexiqueMasque ?? []);
      if (action.masque) m.add(action.cle); else m.delete(action.cle);
      return { ...etat, lexiqueMasque: [...m] };
    }
    case "reformule_proposee":
      return { ...etat, reformule: { ...(etat.reformule ?? {}), [action.espaceId]: action.jour } };
    case "reprise":
      return { ...etat, reprise: action.texte };
    case "identite":
      return { ...etat, identite: identiteValide({ ...(etat.identite ?? IDENTITE_PAR_DEFAUT), ...action.modif, modifieLe: action.maintenant }) };
    case "affichage":
      return { ...etat, affichage: affichageValide({ ...(etat.affichage ?? AFFICHAGE_PAR_DEFAUT), ...action.modif }) };
    case "theme": // bouton lune/soleil : choix explicite pour cet appareil
      return { ...etat, theme: action.theme, affichage: { ...(etat.affichage ?? AFFICHAGE_PAR_DEFAUT), theme: action.theme === "dark" ? "sombre" : "clair" } };
    case "reinitialiser":
      return action.etat;
  }
}

const Contexte = createContext<{ etat: Etat; envoyer: Dispatch<Action> } | null>(null);

/** Affichage de l'appareil ; avant J14, seul le thème clair/sombre existait. */
const affichageDe = (e: Etat) => e.affichage ?? { ...AFFICHAGE_PAR_DEFAUT, theme: e.theme === "dark" ? "sombre" as const : "clair" as const };

/** Sauvegarde immédiate du magasin réel (avant d'entrer dans la démo). */
let sauverMaintenant: (() => Promise<void>) | null = null;
export const sauverAvantDemo = () => sauverMaintenant?.() ?? Promise.resolve();

export function FournisseurEtat({ children, bacASable }: { children: ReactNode; bacASable?: Etat }) {
  const [initial, setInitial] = useState<Etat | null>(bacASable ?? null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    if (bacASable) return; // démo : rien n'est lu ni écrit
    charger()
      .then((e) => { setInitial(e ?? etatVide()); if (e) { const textes = e.notes.map((n) => n.texte); rangerPieces(textes); rangerDocuments(textes); } })
      .catch((err: unknown) => { setErreur(String(err)); setInitial(etatVide()); });
  }, []);
  if (!initial) return null;
  return <Magasin initial={initial} erreur={erreur} persistance={!bacASable}>{children}</Magasin>;
}

function Magasin({ initial, erreur, persistance, children }: { initial: Etat; erreur: string; persistance: boolean; children: ReactNode }) {
  const [etat, envoyer] = useReducer(reduireVersionne, initial);
  const dernier = useRef(etat);
  dernier.current = etat;

  // Thème automatique : suit le système en direct.
  useEffect(() => {
    const m = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!m) return;
    const changer = () => appliquerApparence(dernier.current.identite, affichageDe(dernier.current));
    m.addEventListener("change", changer);
    return () => m.removeEventListener("change", changer);
  }, []);

  useEffect(() => {
    appliquerApparence(etat.identite, affichageDe(etat));
    // Coffre illisible, ou démo : on n'écrit RIEN.
    if (erreur || !persistance) return;
    const minuteur = window.setTimeout(() => {
      enregistrer(etat).catch((e: unknown) => console.error("Sauvegarde impossible", e));
    }, 400);
    return () => clearTimeout(minuteur);
  }, [etat, erreur, persistance]);

  useEffect(() => {
    if (!persistance) return;
    const sauver = () => { if (!erreur) void enregistrer(dernier.current).catch(() => {}); };
    sauverMaintenant = () => (erreur ? Promise.resolve() : enregistrer(dernier.current).catch(() => {}));
    // Android peut tuer l'app en arrière-plan : on écrit dès qu'elle est masquée.
    const masquee = () => { if (document.visibilityState === "hidden") sauver(); };
    window.addEventListener("pagehide", sauver);
    document.addEventListener("visibilitychange", masquee);
    return () => { sauverMaintenant = null; window.removeEventListener("pagehide", sauver); document.removeEventListener("visibilitychange", masquee); };
  }, [erreur, persistance]);

  useEffect(() => { if (erreur) console.error("Coffre illisible, données de démonstration chargées :", erreur); }, [erreur]);
  return (
    <Contexte.Provider value={{ etat, envoyer }}>
      {erreur && <div className="alerte" role="alert">Ton coffre n'a pas pu être lu. Grio n'écrit rien : tes fichiers restent intacts.</div>}
      {children}
    </Contexte.Provider>
  );
}

export function useEtat() {
  const c = useContext(Contexte);
  if (!c) throw new Error("useEtat hors de FournisseurEtat");
  return c;
}

export const nouvelId = () => crypto.randomUUID();
