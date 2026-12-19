import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import type { Aller } from "../navigation";

/** Les lignes qui commencent par « ? » deviennent des questions de révision. */
export function questionsDe(texte: string): string[] {
  return texte
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("?"))
    .map((l) => l.replace(/^\?\s*/, ""))
    .filter(Boolean);
}

export function VueNote({ id, aller }: { id: string; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const n = etat.notes.find((x) => x.id === id);
  if (!n) return <div className="page"><p className="vide">Cette note n'existe plus.</p></div>;
  const e = etat.espaces.find((x) => x.id === n.espaceId);
  const questions = questionsDe(n.texte);

  return (
    <div className="page">
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: e && estActivite(e) ? "activites" : "cours" })}>Classeur</button> /
        {e && <button onClick={() => aller({ nom: "espace", id: e.id })}>{e.nom}</button>}
      </p>
      <input className="titre-note" value={n.titre} placeholder="Titre" aria-label="Titre de la note" onChange={(ev) => envoyer({ type: "maj_note", id, titre: ev.target.value })} />
      <textarea className="editeur" value={n.texte} aria-label="Contenu de la note" placeholder="Écris. Commence une ligne par « ? » pour en faire une question de révision."
        onChange={(ev) => envoyer({ type: "maj_note", id, texte: ev.target.value })} />
      <section className="bloc">
        <span className="etiquette">Questions de cette note</span>
        {questions.length ? (
          <div className="lignes">{questions.map((q, i) => <div key={i} className="ligne">{q}</div>)}</div>
        ) : <p className="vide">Aucune pour l'instant. Commence une ligne par « ? ».</p>}
      </section>
    </div>
  );
}
