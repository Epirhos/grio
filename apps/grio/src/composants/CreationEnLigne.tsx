/**
 * Créer un cours ou une activité sans fenêtre : un champ s'ouvre dans la liste.
 * Entrée crée et laisse le champ ouvert pour enchaîner ; Échap ou un champ vide referme.
 * Le genre vient de l'endroit cliqué, la couleur est attribuée (libre) automatiquement.
 */
import { useState } from "react";
import { nouvelId, useEtat } from "../etat/magasin";
import { couleurLibre } from "../etat/types";
import { Pastille } from "./communs";
import { annoncer } from "./Annonce";

export function CreationEnLigne({ genre, fermer, className = "", parentId, couleurParent }: { genre: "cours" | "activite"; fermer: () => void; className?: string; parentId?: string; couleurParent?: string }) {
  const { etat, envoyer } = useEtat();
  const [nom, setNom] = useState("");
  const activite = genre === "activite";
  const couleur = couleurLibre(etat.espaces, activite);

  const creer = () => {
    const n = nom.trim();
    if (!n) { fermer(); return; }
    envoyer({ type: "creer_espace", espace: { id: nouvelId(), nom: n, type: activite ? "activite" : "matiere", couleur: couleurParent ?? couleur, ...(parentId ? { parentId } : {}) } });
    annoncer(`${activite ? "Activité" : "Cours"} « ${n} » ${activite ? "créée" : "créé"}.`);
    setNom("");
  };

  return (
    <label className={`creation-en-ligne ${className}`}>
      <Pastille espace={{ type: activite ? "activite" : "matiere", couleur: couleurParent ?? couleur }} />
      <input autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder={parentId ? "Nouvelle sous-activité" : activite ? "Nouvelle activité" : "Nouveau cours"}
        aria-label={activite ? "Nom de la nouvelle activité" : "Nom du nouveau cours"}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); creer(); }
          if (e.key === "Escape") fermer();
        }}
        onBlur={() => { if (nom.trim()) creer(); fermer(); }} />
    </label>
  );
}
