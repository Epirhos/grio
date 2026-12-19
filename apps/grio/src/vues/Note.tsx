import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extension-placeholder";
import { questionsDe } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import type { Aller } from "../navigation";

/**
 * Éditeur riche (titres, listes, gras, code…) écrit en Markdown : le fichier
 * du coffre reste lisible hors de Grio. Raccourcis Markdown : « # », « - », « 1. », « > », « ``` ».
 */
function Editeur({ texte, changer }: { texte: string; changer: (md: string) => void }) {
  const editeur = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      Markdown,
      Placeholder.configure({ placeholder: "Écris. Une ligne qui commence par « ? » devient une question de révision." }),
    ],
    content: texte,
    contentType: "markdown",
    editorProps: { attributes: { class: "editeur riche", "aria-label": "Contenu de la note" } },
    onUpdate: ({ editor }) => changer(editor.getMarkdown()),
  });
  return <EditorContent editor={editeur} />;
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
      <Editeur key={id} texte={n.texte} changer={(texte) => envoyer({ type: "maj_note", id, texte })} />
      <section className="bloc">
        <span className="etiquette">Questions de cette note</span>
        {questions.length ? (
          <div className="lignes">{questions.map((q, i) => <div key={i} className="ligne">{q}</div>)}</div>
        ) : <p className="vide">Aucune pour l'instant. Commence une ligne par « ? ».</p>}
      </section>
      <Suppression supprimer={() => { envoyer({ type: "supprimer_note", id }); aller(e ? { nom: "espace", id: e.id } : { nom: "classeur", onglet: "cours" }); }} />
    </div>
  );
}

function Suppression({ supprimer }: { supprimer: () => void }) {
  const [confirmer, setConfirmer] = useState(false);
  return (
    <div className="actions" style={{ marginTop: "var(--sp-6)" }}>
      {confirmer ? (
        <>
          <span className="t3" style={{ fontSize: "var(--fs-13)" }}>Le fichier de la note sera supprimé du coffre.</span>
          <button className="btn" onClick={supprimer}>Supprimer</button>
          <button className="btn discret" onClick={() => setConfirmer(false)}>Garder</button>
        </>
      ) : <button className="btn discret" onClick={() => setConfirmer(true)}>Supprimer la note</button>}
    </div>
  );
}
