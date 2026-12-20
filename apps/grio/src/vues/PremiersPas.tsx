/**
 * Premier lancement : Grio est vide. L'élève tape ses cours (et s'il veut ses
 * activités), séparés par Entrée ou des virgules ; un seul bouton crée tout.
 * Couleurs attribuées automatiquement, modifiables ensuite.
 */
import { ChoixAmbiance } from "../composants/Apparence";
import { useState } from "react";
import { X } from "lucide-react";
import type { Espace } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { couleurLibre } from "../etat/types";
import { etatDeDemo } from "../donnees/demo";
import { Pastille } from "../composants/communs";

function Liste({ titre, aide, exemple, activite, noms, couleurs, changer }: {
  titre: string; aide: string; exemple: string; activite: boolean; noms: string[]; couleurs: string[]; changer: (n: string[]) => void;
}) {
  const [texte, setTexte] = useState("");
  const ajouter = (brut: string) => {
    const nouveaux = brut.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && !noms.some((n) => n.toLowerCase() === x.toLowerCase()));
    if (nouveaux.length) changer([...noms, ...nouveaux]);
    setTexte("");
  };
  return (
    <section className="bloc">
      <span className="etiquette">{titre}</span>
      <p className="t2" style={{ fontSize: "var(--fs-13)", margin: "0 0 10px" }}>{aide}</p>
      <div className="saisie-liste">
        <input value={texte} placeholder={exemple} aria-label={titre}
          onChange={(e) => { if (/[,;\n]/.test(e.target.value)) ajouter(e.target.value); else setTexte(e.target.value); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouter(texte); } }}
          onBlur={() => { if (texte.trim()) ajouter(texte); }} />
        <button type="button" className="btn" style={{ height: 40 }} disabled={!texte.trim()} onClick={() => ajouter(texte)}>Ajouter</button>
      </div>
      {noms.length > 0 && (
        <div className="puces">
          {noms.map((n, i) => (
            <span key={n} className="puce">
              <Pastille espace={{ type: activite ? "activite" : "matiere", couleur: couleurs[i] ?? "blue" }} />{n}
              <button type="button" aria-label={`Retirer ${n}`} onClick={() => changer(noms.filter((x) => x !== n))}><X className="ico" style={{ width: 13, height: 13 }} /></button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}


export function PremiersPas() {
  const { envoyer } = useEtat();
  const [cours, setCours] = useState<string[]>([]);
  const [activites, setActivites] = useState<string[]>([]);

  // Même calcul pour l'aperçu et la création : les couleurs vues sont celles obtenues.
  const espaces: Espace[] = [];
  for (const nom of cours) espaces.push({ id: "", nom, type: "matiere", couleur: couleurLibre(espaces, false) });
  for (const nom of activites) espaces.push({ id: "", nom, type: "activite", couleur: couleurLibre(espaces, true) });
  const couleurs = espaces.map((e) => e.couleur ?? "blue");

  const commencer = () => {
    for (const e of espaces) envoyer({ type: "creer_espace", espace: { ...e, id: nouvelId() } });
  };

  return (
    <div className="page premiers-pas">
      <h1>Bienvenue dans Grio</h1>
      <p className="sous-titre">Commence par tes cours. Tu pourras tout modifier ensuite dans le Classeur.</p>
      <Liste titre="Tes cours" aide="Un par ligne, ou séparés par des virgules." exemple="Ex. Cybersécurité, Anglais, Maths" activite={false} noms={cours} couleurs={couleurs.slice(0, cours.length)} changer={setCours} />
      <Liste titre="Tes activités (facultatif)" aide="Sport, écriture, comptes, job… tout ce qui compte en dehors des cours." exemple="Ex. Basket, Écriture" activite noms={activites} couleurs={couleurs.slice(cours.length)} changer={setActivites} />
      <div className="bloc premiers-ambiance">
        <span className="etiquette">Ton ambiance (facultatif)</span>
        <p className="t3">Pour reconnaître ton Grio d'un coup d'œil. Tu pourras tout changer dans Réglages.</p>
        <ChoixAmbiance compact />
      </div>
      <div className="actions" style={{ marginTop: "var(--sp-6)" }}>
        <button className="btn principal" disabled={!cours.length && !activites.length} onClick={commencer}>
          C'est parti{cours.length + activites.length ? ` (${cours.length + activites.length})` : ""}
        </button>
        <button className="btn discret" onClick={() => envoyer({ type: "reinitialiser", etat: etatDeDemo() })}>Voir une démonstration d'abord</button>
      </div>
    </div>
  );
}
