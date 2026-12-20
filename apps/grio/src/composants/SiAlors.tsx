/**
 * « Si… alors » sur la fiche (C4, J31, ADR 0028). Ébauche grisée + « Utiliser » : rien n'est enregistré
 * sans geste de l'élève. Déplié pour les tâches de plus d'1 h ou avec échéance ; replié sinon.
 */
import { useEffect, useRef, useState } from "react";
import { LONGUEUR_MAX_SI_ALORS, siAlorsValide, suggestionSiAlors, type Tache } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dateLocaleDe, heureCourte, jourLong } from "../donnees/temps";

const CLE = "grio.siAlors";
const suggestionsMasquees = () => localStorage.getItem(CLE) === "masque";

/** Ouvrir la fiche avec le curseur dans le champ (après un ajout rapide). */
export const viserSiAlors: { id: string | null } = { id: null };

export function ChampSiAlors({ tache, enregistrer }: { tache: Tache; enregistrer: (s: string | null) => void }) {
  const { etat } = useEtat();
  const [texte, setTexte] = useState(tache.siAlors ?? "");
  const [masque, setMasque] = useState(suggestionsMasquees);
  const vise = viserSiAlors.id === tache.id;
  const [ouvert, setOuvert] = useState(() => vise || !!tache.siAlors || ((tache.dureeEstimee ?? 0) > 60 || !!tache.echeance));
  const champ = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setTexte(tache.siAlors ?? ""); }, [tache.id, tache.siAlors]);
  useEffect(() => { if (vise) { viserSiAlors.id = null; champ.current?.focus(); } }, [vise]);

  const prochain = etat.creneaux.filter((c) => c.tacheId === tache.id && Date.parse(c.debut) > Date.now()).sort((a, b) => a.debut.localeCompare(b.debut))[0];
  const etape = etat.taches.filter((x) => x.parentId === tache.id && x.etat !== "fait" && x.etat !== "abandonne").sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))[0];
  const jour = (iso: string) => jourLong(dateLocaleDe(iso)).split(" ")[0]!.toLowerCase();
  const ebauche = suggestionSiAlors({
    ...(prochain ? { creneau: { jour: jour(prochain.debut), heure: heureCourte(prochain.debut) } } : {}),
    ...(!prochain && tache.echeance ? { echeance: jour(tache.echeance) } : {}),
    ...(etape ? { etape: etape.titre } : {}),
  });
  const valider = (s: string) => { const t = s.trim(); if (t === (tache.siAlors ?? "")) return; if (!t) enregistrer(null); else if (siAlorsValide(t)) enregistrer(t); };

  if (!ouvert) return <button className="puce ajout si-alors-ouvrir" onClick={() => { setOuvert(true); setTimeout(() => champ.current?.focus(), 0); }}>+ Si… alors</button>;
  return (
    <div className="champ si-alors">
      <span className="etiquette">Si… alors · facultatif</span>
      <textarea ref={champ} className="champ-texte" rows={2} value={texte} maxLength={LONGUEUR_MAX_SI_ALORS}
        placeholder={masque ? "Si <moment précis>, alors <première action>" : ebauche} aria-label="Si… alors"
        onChange={(e) => setTexte(e.target.value.replace(/[\r\n]+/g, " "))} onBlur={() => valider(texte)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }} />
      {!texte && !masque && (
        <div className="actions">
          <button className="btn discret" onClick={() => {
            // Ébauche à finir : curseur à la fin de l'action, enregistrée seulement au départ du champ.
            setTexte(ebauche);
            setTimeout(() => { const c = champ.current; if (c) { c.focus(); c.setSelectionRange(ebauche.length, ebauche.length); } }, 0);
          }}>Utiliser</button>
          <button className="btn discret t3" onClick={() => { localStorage.setItem(CLE, "masque"); setMasque(true); }}>Ne plus suggérer</button>
        </div>
      )}
      <p className="t3 aide-si-alors">Un moment précis et une première action : c'est ce qui aide à démarrer.</p>
    </div>
  );
}

/** Ligne discrète (Prochain pas, focus). Texte brut. */
export function LigneSiAlors({ texte }: { texte?: string | undefined }) {
  if (!texte) return null;
  return <p className="ligne-si-alors">{texte}</p>;
}
