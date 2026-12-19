import { useEtat } from "../etat/magasin";
import { questionsDe, titreDeNote } from "@grio/core";
import type { Aller } from "../navigation";

/**
 * Jalon J1 : la file de révision liste les questions « ? » des notes.
 * Les cartes avec planification FSRS arrivent au jalon J6.
 */
export function Reviser({ aller }: { aller: Aller }) {
  const { etat } = useEtat();
  const questions = etat.notes.flatMap((n) => questionsDe(n.texte).map((q) => ({ q, note: n })));
  return (
    <div className="page">
      <h1>Réviser</h1>
      <p className="sous-titre">{questions.length ? `${questions.length} question${questions.length > 1 ? "s" : ""} tirée${questions.length > 1 ? "s" : ""} de tes notes` : "Rien à réviser pour l'instant"}</p>
      <section className="bloc">
        {questions.length ? (
          <div className="lignes">
            {questions.map(({ q, note }, i) => (
              <button key={i} className="ligne" onClick={() => aller({ nom: "note", id: note.id })}>{q}<span className="fin">{titreDeNote(note)}</span></button>
            ))}
          </div>
        ) : <p className="vide">Dans une note, commence une ligne par « ? » : elle apparaîtra ici.</p>}
      </section>
    </div>
  );
}
