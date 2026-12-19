/**
 * Créer ou modifier un cours ou une activité.
 * Création : un nom suffit (Entrée), le reste a une valeur par défaut sensée.
 */
import { useState } from "react";
import type { Espace, TypeEspace, UniteObjectif } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { COULEURS, couleurLibre, estActivite, type CleCouleur } from "../etat/types";
import { varCouleur } from "./communs";
import { annoncer } from "./Annonce";

export type DemandeEspace = { genre: "cours" | "activite" } | { id: string };

const TYPES_ACTIVITE: { type: TypeEspace; libelle: string }[] = [
  { type: "sport", libelle: "Sport" },
  { type: "creation", libelle: "Création" },
  { type: "reseau_social", libelle: "Réseaux sociaux" },
  { type: "ecriture", libelle: "Écriture" },
  { type: "projet", libelle: "Projet, job" },
  { type: "autre", libelle: "Autre" },
];
const UNITES: { unite: UniteObjectif; libelle: string }[] = [
  { unite: "seances", libelle: "séances" },
  { unite: "minutes", libelle: "minutes" },
  { unite: "publications", libelle: "publications" },
  { unite: "mots", libelle: "mots" },
];
const NOMS_COULEURS: Record<CleCouleur, string> = { blue: "Bleu", violet: "Violet", amber: "Ambre", teal: "Sarcelle", green: "Vert", rose: "Rose" };

export function DialogueEspace({ demande, fermer, ouvrir }: { demande: DemandeEspace; fermer: () => void; ouvrir?: (id: string) => void }) {
  const { etat, envoyer } = useEtat();
  const existant = "id" in demande ? etat.espaces.find((e) => e.id === demande.id) : undefined;
  const activiteInitiale = existant ? estActivite(existant) : "genre" in demande && demande.genre === "activite";

  const [nom, setNom] = useState(existant?.nom ?? "");
  const [activite, setActivite] = useState(activiteInitiale);
  const [typeActivite, setTypeActivite] = useState<TypeEspace>(existant && estActivite(existant) ? existant.type : "autre");
  const [couleur, setCouleur] = useState<string>(existant?.couleur ?? couleurLibre(etat.espaces, activiteInitiale));
  const [objectif, setObjectif] = useState(existant?.objectif ? String(existant.objectif.valeur) : "");
  const [unite, setUnite] = useState<UniteObjectif>(existant?.objectif?.unite ?? "seances");
  const [confirmer, setConfirmer] = useState(false);

  const utilise = existant
    ? etat.notes.some((n) => n.espaceId === existant.id) || etat.creneaux.some((c) => c.espaceId === existant.id) || etat.taches.some((t) => t.espaceId === existant.id)
    : false;
  const valeurObjectif = Number(objectif);

  const enregistrer = () => {
    const n = nom.trim();
    if (!n) return;
    const champs: Omit<Espace, "id"> = {
      nom: n,
      type: activite ? typeActivite : "matiere",
      couleur,
      ...(activite && valeurObjectif > 0 ? { objectif: { unite, valeur: Math.round(valeurObjectif) } } : {}),
      ...(existant?.archive ? { archive: true } : {}),
    };
    if (existant) {
      // Remplacement complet : l'objectif peut être retiré ; icône et UE sont conservées.
      envoyer({ type: "remplacer_espace", espace: {
        id: existant.id, ...champs,
        ...(existant.icone ? { icone: existant.icone } : {}), ...(existant.ueId ? { ueId: existant.ueId } : {}),
      } });
      fermer();
    } else {
      const id = nouvelId();
      envoyer({ type: "creer_espace", espace: { id, ...champs } });
      annoncer(`${activite ? "Activité" : "Cours"} « ${n} » créé${activite ? "e" : ""}.`);
      fermer();
      ouvrir?.(id);
    }
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label={existant ? `Modifier ${existant.nom}` : "Nouvel espace"}
        onSubmit={(e) => { e.preventDefault(); enregistrer(); }} onKeyDown={(e) => { if (e.key === "Escape") fermer(); }}>
        <h2>{existant ? "Modifier" : activite ? "Nouvelle activité" : "Nouveau cours"}</h2>

        <label className="champ"><span className="etiquette">Nom</span>
          <input autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder={activite ? "Ex. Basket, écriture, alternance" : "Ex. Cybersécurité, Anglais"} />
        </label>

        <div className="segments" role="group" aria-label="Genre" style={{ marginTop: 0, alignSelf: "flex-start" }}>
          <button type="button" aria-pressed={!activite} onClick={() => setActivite(false)}>Cours</button>
          <button type="button" aria-pressed={activite} onClick={() => setActivite(true)}>Activité</button>
        </div>

        {activite && (
          <div className="rangee">
            <label className="champ"><span className="etiquette">Genre d'activité</span>
              <select value={typeActivite} onChange={(e) => setTypeActivite(e.target.value as TypeEspace)}>
                {TYPES_ACTIVITE.map((t) => <option key={t.type} value={t.type}>{t.libelle}</option>)}
              </select>
            </label>
            <label className="champ"><span className="etiquette">Objectif par semaine (facultatif)</span>
              <span className="objectif">
                <input type="number" min={0} inputMode="numeric" value={objectif} onChange={(e) => setObjectif(e.target.value)} placeholder="—" aria-label="Valeur de l'objectif" />
                <select value={unite} onChange={(e) => setUnite(e.target.value as UniteObjectif)} aria-label="Unité de l'objectif">
                  {UNITES.map((u) => <option key={u.unite} value={u.unite}>{u.libelle}</option>)}
                </select>
              </span>
            </label>
          </div>
        )}

        <div className="champ"><span className="etiquette">Couleur</span>
          <div className="nuancier" role="radiogroup" aria-label="Couleur">
            {COULEURS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={couleur === c} aria-label={NOMS_COULEURS[c]} style={varCouleur(c)}
                className={activite ? "anneau" : ""} onClick={() => setCouleur(c)} />
            ))}
          </div>
        </div>

        {existant && (
          <div className="zone-gestion">
            <button type="button" className="btn" onClick={() => { envoyer({ type: "maj_espace", id: existant.id, modif: { archive: !existant.archive } }); annoncer(existant.archive ? `« ${existant.nom} » est de retour.` : `« ${existant.nom} » archivé : masqué, rien n'est perdu.`); fermer(); }}>
              {existant.archive ? "Restaurer" : "Archiver"}
            </button>
            {utilise ? (
              <span className="t3">Contient des notes, créneaux ou tâches : archive-le plutôt, rien ne sera perdu.</span>
            ) : confirmer ? (
              <>
                <button type="button" className="btn" onClick={() => { envoyer({ type: "supprimer_espace", id: existant.id }); fermer(); }}>Supprimer définitivement</button>
                <button type="button" className="btn discret" onClick={() => setConfirmer(false)}>Garder</button>
              </>
            ) : <button type="button" className="btn discret" onClick={() => setConfirmer(true)}>Supprimer</button>}
          </div>
        )}

        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal" disabled={!nom.trim()}>{existant ? "Enregistrer" : "Créer"}</button>
        </div>
      </form>
    </div>
  );
}
