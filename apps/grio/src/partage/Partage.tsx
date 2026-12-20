/**
 * « Partager vers Grio » (J36, ADR 0033) : feuille courte à l'arrivée d'un partage Android.
 * Nouvelle note (privée, contenu tiers) · Ajouter à une note · Tâche (saisie rapide pré-remplie).
 * Le cours courant est proposé, jamais imposé ; le lien n'est jamais ouvert ni téléchargé.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Link2, Share2 } from "lucide-react";
import { lirePartage, suggererRangement, type PartageLu } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { annoncer } from "../composants/Annonce";
import { Pastille } from "../composants/communs";

type Choix = "note" | "ajout" | "tache";
const CLE = "grio.partageChoix";

/** Demande au plugin le partage en attente, au lancement et à chaque retour au premier plan. */
export function usePartage(): [PartageLu | null, () => void] {
  const [lu, setLu] = useState<PartageLu | null>(null);
  useEffect(() => {
    // Sur ordinateur, le plugin n'existe pas : l'appel échoue sans bruit.
    if (!("__TAURI_INTERNALS__" in window)) return;
    const lire = () => {
      if (document.visibilityState !== "visible") return;
      void invoke<{ texte?: string; sujet?: string; capture?: boolean }>("plugin:partage|lire").then((p) => {
        // Tuile « Capturer » des Réglages rapides (J45) : la saisie rapide s'ouvre.
        if (p?.capture === true) window.dispatchEvent(new Event("grio:saisie-rapide"));
        if (!p?.texte && !p?.sujet) return;
        const r = lirePartage({ texte: p.texte ?? "", ...(p.sujet ? { sujet: p.sujet } : {}) }, new Date().toISOString());
        if (r) setLu(r);
      }).catch(() => {});
    };
    lire();
    document.addEventListener("visibilitychange", lire);
    return () => document.removeEventListener("visibilitychange", lire);
  }, []);
  return [lu, () => setLu(null)];
}

export function FeuillePartage({ lu, fermer, ouvrirNote, saisir }: { lu: PartageLu; fermer: () => void; ouvrirNote: (id: string) => void; saisir: (texte: string) => void }) {
  const { etat, envoyer } = useEtat();
  const [choix, setChoix] = useState<Choix>(() => (localStorage.getItem(CLE) as Choix | null) ?? "note");
  const propose = suggererRangement(etat.espaces, etat.creneaux, etat.notes, new Date()).certain;
  const [cours, setCours] = useState<string>(propose ?? "");
  const recentes = [...etat.notes].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)).slice(0, 5);
  const [cible, setCible] = useState<string>(recentes[0]?.id ?? "");
  const actifs = etat.espaces.filter((e) => !e.archive);

  const valider = () => {
    localStorage.setItem(CLE, choix);
    const maintenant = new Date().toISOString();
    if (choix === "tache") { fermer(); saisir(lu.titre); return; }
    if (choix === "ajout" && cible) {
      const n = etat.notes.find((x) => x.id === cible);
      if (!n) return;
      const avant = n.texte;
      envoyer({ type: "maj_note", id: n.id, texte: `${avant.trimEnd()}\n\n${lu.markdown}` });
      annoncer(`Ajouté à « ${n.titre || "Sans titre"} ».`, { libelle: "Annuler", faire: () => envoyer({ type: "maj_note", id: n.id, texte: avant }) });
      fermer();
      return;
    }
    const id = nouvelId();
    // Contenu venu d'une autre appli : note privée par défaut (jamais transmise à l'IA).
    envoyer({ type: "creer_note", note: { id, titre: lu.titre, texte: lu.markdown, modifieLe: maintenant, creeLe: maintenant, privee: true, ...(lu.lien ? { sourceWeb: lu.lien } : {}), ...(cours ? { espaceId: cours } : {}) } });
    annoncer("Note ajoutée, privée.", { libelle: "Annuler", faire: () => envoyer({ type: "supprimer_note", id }) });
    fermer();
    ouvrirNote(id);
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue feuille-partage" role="dialog" aria-label="Ajouter à Grio">
        <span className="etiquette"><Share2 className="ico" aria-hidden="true" />Ajouter à Grio</span>
        <div className="apercu-partage">
          <b>{lu.titre}</b>
          {lu.lien && <span className="t3"><Link2 className="ico" aria-hidden="true" />{new URL(lu.lien).hostname.replace(/^www\./, "")}</span>}
          {lu.extrait && lu.extrait !== lu.titre && <span className="t2">{lu.extrait}</span>}
          {lu.tronque && <span className="t3">Texte long : seul le début sera gardé.</span>}
        </div>
        <div className="segments" role="radiogroup" aria-label="Ajouter comme">
          {([["note", "Note"], ["ajout", "À une note"], ["tache", "Tâche"]] as const).map(([v, l]) => (
            <button key={v} role="radio" aria-checked={choix === v} disabled={v === "ajout" && !recentes.length} onClick={() => setChoix(v)}>{l}</button>
          ))}
        </div>
        {choix === "note" && (
          <div className="puces" role="radiogroup" aria-label="Ranger dans">
            <button className="puce" role="radio" aria-checked={cours === ""} onClick={() => setCours("")}>À ranger</button>
            {actifs.map((e) => <button key={e.id} className="puce" role="radio" aria-checked={cours === e.id} onClick={() => setCours(e.id)}><Pastille espace={e} />{e.nom}</button>)}
          </div>
        )}
        {choix === "ajout" && (
          <div className="lignes" role="radiogroup" aria-label="Note">
            {recentes.map((n) => <button key={n.id} className="ligne" role="radio" aria-checked={cible === n.id} onClick={() => setCible(n.id)}>{n.titre || "Sans titre"}</button>)}
          </div>
        )}
        {choix === "tache" && <p className="t3">La saisie rapide s'ouvre avec ce texte : vérifie le titre et l'échéance.</p>}
        <p className="t3">{choix === "tache" ? "" : "Privée par défaut : jamais transmise à un assistant IA. Le lien n'est pas ouvert."}</p>
        <div className="actions" style={{ justifyContent: "flex-end" }}>
          <button className="btn discret" onClick={fermer}>Annuler</button>
          <button className="btn principal" autoFocus onClick={valider}>{choix === "tache" ? "Continuer" : "Ajouter"}</button>
        </div>
      </div>
    </div>
  );
}
