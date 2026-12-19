/**
 * Boîte « À ranger » : les notes prises sans cours. Ton neutre, jamais d'alerte :
 * une note peut y rester. « Ranger » en un toucher grâce aux 3 cours les plus probables.
 */
import { useMemo } from "react";
import { suggererRangement, titreDeNote } from "@grio/core";
import { useEtat } from "../etat/magasin";
import type { Aller } from "../navigation";
import { Pastille } from "./communs";

export function ARanger({ aller }: { aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const notes = etat.notes.filter((n) => !n.espaceId && (n.titre.trim() || n.texte.trim()));
  const ordre = useMemo(
    () => suggererRangement(etat.espaces, etat.creneaux, etat.notes, new Date()).ordre.slice(0, 3),
    [etat.espaces, etat.creneaux, etat.notes],
  );
  if (!notes.length) return null;
  const proposes = ordre.map((id) => etat.espaces.find((e) => e.id === id)).filter((e): e is NonNullable<typeof e> => !!e);

  return (
    <section className="bloc a-ranger">
      <span className="etiquette">À ranger · {notes.length}</span>
      <div className="lignes">
        {notes.map((n) => (
          <div key={n.id} className="ligne note-a-ranger">
            <button className="titre" onClick={() => aller({ nom: "note", id: n.id })}>{titreDeNote(n)}</button>
            <span className="fin rangement-rapide">
              {proposes.map((e) => (
                <button key={e.id} className="puce" onClick={() => envoyer({ type: "ranger_note", id: n.id, espaceId: e.id })} aria-label={`Ranger dans ${e.nom}`}>
                  <Pastille espace={e} />{e.nom}
                </button>
              ))}
              <button className="btn discret" onClick={() => aller({ nom: "note", id: n.id })}>Autre…</button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
