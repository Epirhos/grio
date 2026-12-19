/**
 * « Ranger dans » : tous les cours et activités en une rangée, les plus probables
 * d'abord (en cours → prochain → dernier → utilisé cette semaine : règle fixe, sans IA).
 * Un toucher range la note (2e clic). Alt+1…9 au clavier. « + Nouveau cours » sur place.
 */
import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { suggererRangement } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { couleurLibre, type NoteBrouillon } from "../etat/types";
import { Pastille } from "./communs";

export function RangerDans({ note }: { note: NoteBrouillon }) {
  const { etat, envoyer } = useEtat();
  const [ouvert, setOuvert] = useState(false);
  const [filtre, setFiltre] = useState("");
  const [creation, setCreation] = useState<string | null>(null);
  const espace = etat.espaces.find((e) => e.id === note.espaceId);

  // L'ordre est figé à l'ouverture de la note : les puces ne bougent pas sous le doigt.
  const ordre = useMemo(
    () => suggererRangement(etat.espaces, etat.creneaux, etat.notes.filter((n) => n.id !== note.id), new Date()).ordre,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [note.id, etat.espaces.length],
  );
  const liste = ordre
    .map((id) => etat.espaces.find((e) => e.id === id))
    .filter((e): e is NonNullable<typeof e> => !!e && (!filtre || e.nom.toLowerCase().includes(filtre.toLowerCase())));

  const rangee = !espace || ouvert || (note.propose === true && !note.texte.trim());
  const ranger = (id: string | null) => { envoyer({ type: "ranger_note", id: note.id, espaceId: id }); setOuvert(false); setFiltre(""); };

  useEffect(() => {
    if (!rangee) return;
    const touche = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const i = Number(e.key) - 1;
      const cible = liste[i];
      if (i >= 0 && i < 9 && cible) { e.preventDefault(); ranger(cible.id); }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  if (!rangee && espace) {
    return (
      <div className="ranger fermee">
        <button className="puce choisie" onClick={() => setOuvert(true)} aria-label={`Rangée dans ${espace.nom}. Changer`}>
          <Pastille espace={espace} />{espace.nom}
        </button>
      </div>
    );
  }

  return (
    <div className="ranger" role="group" aria-label="Ranger dans">
      <span className="etiquette">{note.propose && espace ? "Proposé (cours en cours) :" : "Ranger dans :"}</span>
      <div className="rangee-puces">
        {ordre.length > 8 && (
          <input className="puce filtre" value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer…" aria-label="Filtrer les cours" />
        )}
        {liste.map((e, i) => (
          <button key={e.id} className={`puce${e.id === note.espaceId ? " choisie" : ""}`} aria-pressed={e.id === note.espaceId}
            onClick={() => ranger(e.id)} title={i < 9 ? `Alt+${i + 1}` : undefined}>
            <Pastille espace={e} />{e.nom}
            {e.id === note.espaceId && note.propose && <small>proposé</small>}
          </button>
        ))}
        {creation === null ? (
          <button className="puce ajout" onClick={() => setCreation("")}><Plus className="ico" style={{ width: 13, height: 13 }} />Nouveau cours</button>
        ) : (
          <input className="puce filtre" autoFocus value={creation} placeholder="Nom du cours" aria-label="Nom du nouveau cours"
            onChange={(e) => setCreation(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setCreation(null);
              if (e.key === "Enter" && creation.trim()) {
                const id = nouvelId();
                envoyer({ type: "creer_espace", espace: { id, nom: creation.trim(), type: "matiere", couleur: couleurLibre(etat.espaces, false) } });
                ranger(id);
                setCreation(null);
              }
            }}
            onBlur={() => setCreation(null)} />
        )}
        {espace && <button className="puce discrete" onClick={() => ranger(null)}>À ranger plus tard</button>}
      </div>
    </div>
  );
}
