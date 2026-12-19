import { useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extension-placeholder";
import { CircleHelp, Link2, Lock, LockOpen } from "lucide-react";
import { questionsDe, titreDeNote } from "@grio/core";
import { RangerDans } from "../composants/RangerDans";
import { LienNote } from "../composants/LienNote";
import { ChoixNote } from "../composants/ChoixNote";
import { Pastille } from "../composants/communs";
import { nouvelId, useEtat } from "../etat/magasin";
import { useIndex } from "../etat/index";
import { estActivite } from "../etat/types";
import type { Aller } from "../navigation";

/** Où ouvrir le choix de note : « Lier » (sélection) ou raccourci « [[ » (plage à remplacer). */
type Liaison = { de: number; a: number; requete: string; position?: { x: number; y: number } };

/**
 * Éditeur riche (titres, listes, gras, code…) écrit en Markdown : le fichier
 * du coffre reste lisible hors de Grio. Raccourcis Markdown : « # », « - », « 1. », « > », « ``` ».
 * Liens entre notes : bouton « Lier » (sélection, stylet) ou « [[ » (ADR 0006).
 */
function Editeur({ id, texte, changer, aller }: { id: string; texte: string; changer: (md: string) => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const index = useIndex();
  const [liaison, setLiaison] = useState<Liaison | null>(null);
  // Les options du nœud lisent toujours l'état le plus récent.
  const courant = useRef({ index, etat });
  courant.current = { index, etat };
  const editeurRef = useRef<Editor | null>(null);

  const creerNote = (titre: string) => {
    const nid = nouvelId();
    const maintenant = new Date().toISOString();
    const source = courant.current.etat.notes.find((n) => n.id === id);
    envoyer({ type: "creer_note", note: { id: nid, titre, texte: "", modifieLe: maintenant, creeLe: maintenant, ...(source?.espaceId ? { espaceId: source.espaceId } : {}) } });
    return nid;
  };

  const editeur = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      Markdown,
      Placeholder.configure({ placeholder: "Écris. Une ligne qui commence par « ? » devient une carte de révision, la réponse en dessous." }),
      LienNote.configure({
        titreDe: (cible) => {
          const { index: ix } = courant.current;
          const nid = ix.resoudre(cible);
          return nid ? { id: nid, titre: ix.titre(nid) ?? "Sans titre" } : undefined;
        },
        ouvrir: (cible, repli) => {
          const nid = courant.current.index.resoudre(cible);
          if (nid) { aller({ nom: "note", id: nid }); return; }
          // Note absente : la créer, et faire pointer les liens de cette note vers elle.
          const nouvelle = creerNote(repli || cible);
          const ed = editeurRef.current;
          if (ed) {
            const tr = ed.state.tr;
            ed.state.doc.descendants((node, pos) => {
              if (node.type.name === "lienNote" && node.attrs.cible === cible) tr.setNodeMarkup(pos, undefined, { cible: nouvelle, repli: repli || cible });
            });
            ed.view.dispatch(tr);
          }
          aller({ nom: "note", id: nouvelle });
        },
      }),
    ],
    content: texte,
    contentType: "markdown",
    // Nouvelle note : on écrit tout de suite, sans clic de plus.
    autofocus: texte ? false : "end",
    editorProps: { attributes: { class: "editeur riche", "aria-label": "Contenu de la note" } },
    onUpdate: ({ editor }) => {
      changer(editor.getMarkdown());
      // Raccourci « [[ » : ouvre le choix de note à l'endroit du curseur.
      const { $from, empty } = editor.state.selection;
      if (!empty) return;
      const avant = $from.parent.textBetween(Math.max(0, $from.parentOffset - 60), $from.parentOffset, undefined, "\ufffc");
      if (avant.endsWith("[[")) {
        const c = editor.view.coordsAtPos($from.pos);
        setLiaison({ de: $from.pos - 2, a: $from.pos, requete: "", position: { x: c.left, y: c.bottom + 6 } });
      }
    },
  });
  editeurRef.current = editeur;

  /** Bouton « Lier » : la sélection devient un lien (ou insertion au curseur). */
  const lier = () => {
    if (!editeur) return;
    const { from, to } = editeur.state.selection;
    const texteSel = editeur.state.doc.textBetween(from, to, " ").trim();
    const c = editeur.view.coordsAtPos(to);
    setLiaison({ de: from, a: to, requete: texteSel, position: { x: c.left, y: c.bottom + 6 } });
  };

  /**
   * Bouton « Question » (J9). Avec une sélection : une ligne « ? » est insérée au-dessus du
   * paragraphe, qui reste en place et devient la réponse ; l'élève formule la question
   * (effet de génération). Sans sélection : la ligne courante devient une question.
   */
  const question = () => {
    if (!editeur) return;
    const { $from, empty } = editeur.state.selection;
    const bloc = $from.depth > 0 ? $from.before($from.depth) : 0;
    const texteBloc = $from.parent.textContent;
    if (empty || !texteBloc.trim()) {
      if (texteBloc.startsWith("?")) return;
      editeur.chain().focus().insertContentAt(bloc + 1, "? ").run();
      return;
    }
    editeur.chain().focus()
      .insertContentAt(bloc, { type: "paragraph", content: [{ type: "text", text: "? " }] })
      .setTextSelection(bloc + 3)
      .run();
  };

  const inserer = (cible: string, titreConnu?: string) => {
    if (!editeur || !liaison) return;
    const titre = titreConnu ?? courant.current.index.titre(cible) ?? "";
    editeur.chain().focus().insertContentAt({ from: liaison.de, to: liaison.a }, [
      { type: "lienNote", attrs: { cible, repli: titre } }, { type: "text", text: " " },
    ]).run();
    setLiaison(null);
  };

  return (
    <>
      <div className="barre-editeur" role="toolbar" aria-label="Outils de la note">
        <button className="btn discret" onMouseDown={(e) => e.preventDefault()} onClick={lier} title="Sélectionne un mot puis « Lier », ou tape [[">
          <Link2 className="ico" />Lier
        </button>
        <button className="btn discret" onMouseDown={(e) => e.preventDefault()} onClick={question} title="Sélectionne la réponse puis « Question » : écris la question au-dessus">
          <CircleHelp className="ico" />Question
        </button>
      </div>
      <EditorContent editor={editeur} />
      {liaison && (
        <ChoixNote etiquette="Lier à une note" requete={liaison.requete} exclure={id}
          {...(liaison.position ? { position: liaison.position } : {})}
          choisir={(cible) => inserer(cible)}
          creer={(titre) => inserer(creerNote(titre), titre)}
          fermer={() => { setLiaison(null); editeur?.commands.focus(); }} />
      )}
    </>
  );
}

/** Liens de la note : ce qui y renvoie (avec la phrase), et ce vers quoi elle renvoie. */
function Liens({ id, aller }: { id: string; aller: Aller }) {
  const { etat } = useEtat();
  const index = useIndex();
  const retro = index.retroliens(id);
  const sortants = index.sortants(id);
  if (!retro.length && !sortants.length) {
    return <p className="t3 indice-liens">Aucun lien. Sélectionne un mot puis « Lier » (ou tape [[) pour relier cette note à une autre.</p>;
  }
  const note = (nid: string) => etat.notes.find((n) => n.id === nid);
  return (
    <section className="bloc liens-note" aria-label="Liens">
      {retro.length > 0 && <>
        <span className="etiquette">Renvoient ici · {retro.length}</span>
        <div className="lignes">
          {retro.map((r) => {
            const n = note(r.source);
            if (!n) return null;
            const e = etat.espaces.find((x) => x.id === n.espaceId);
            return (
              <button key={r.source} className="ligne retrolien" onClick={() => aller({ nom: "note", id: r.source })}>
                <span className="titre"><Pastille espace={e} />{titreDeNote(n)}</span>
                <span className="contexte">{r.contexte}</span>
              </button>
            );
          })}
        </div>
      </>}
      {sortants.length > 0 && <>
        <span className="etiquette" style={{ marginTop: retro.length ? "var(--sp-5)" : 0 }}>Cette note renvoie vers · {sortants.length}</span>
        <div className="puces-liens">
          {sortants.map((s, k) => s.cible
            ? <button key={s.cible} className="lien-note" onClick={() => aller({ nom: "note", id: s.cible! })}>{s.affiche}</button>
            : <span key={`x${k}`} className="lien-note absente" title="Note supprimée ou pas encore créée">{s.affiche}</span>)}
        </div>
      </>}
    </section>
  );
}

export function VueNote({ id, aller }: { id: string; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const n = etat.notes.find((x) => x.id === id);

  if (!n) return <div className="page"><p className="vide">Cette note n'existe plus.</p></div>;
  const e = etat.espaces.find((x) => x.id === n.espaceId);
  const questions = questionsDe(n.texte);
  const contexte = n.creneauId ? etat.creneaux.find((c) => c.id === n.creneauId)?.titre : undefined;

  return (
    <div className="page">
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: e && estActivite(e) ? "activites" : "cours" })}>Classeur</button> /
        {e ? <button onClick={() => aller({ nom: "espace", id: e.id })}>{e.nom}</button> : <span> À ranger</span>}
        <button className={`privee${n.privee ? " active" : ""}`} aria-pressed={!!n.privee}
          title={n.privee ? "Privée : jamais transmise à un assistant IA" : "Marquer privée : jamais transmise à un assistant IA"}
          onClick={() => envoyer({ type: "note_privee", id, privee: !n.privee })}>
          {n.privee ? <Lock className="ico" /> : <LockOpen className="ico" />}{n.privee ? "Privée" : "Rendre privée"}
        </button>
      </p>
      <RangerDans note={n} />
      <input className="titre-note" value={n.titre} placeholder="Titre (facultatif)" aria-label="Titre de la note" onChange={(ev) => envoyer({ type: "maj_note", id, titre: ev.target.value })} />
      <Editeur key={id} id={id} texte={n.texte} aller={aller} changer={(texte) => {
        envoyer({ type: "maj_note", id, texte });
        // Écrire = accepter le cours proposé.
        if (n.propose && n.espaceId) envoyer({ type: "ranger_note", id, espaceId: n.espaceId });
      }} />
      <Liens id={id} aller={aller} />
      {questions.length > 0 && (
        <section className="bloc">
          <span className="etiquette">Questions de cette note · à réviser</span>
          <div className="lignes">{questions.map((q, i) => <div key={i} className="ligne">{q}</div>)}</div>
        </section>
      )}
      <Suppression supprimer={() => { envoyer({ type: "supprimer_note", id }); aller(e ? { nom: "espace", id: e.id } : { nom: "classeur", onglet: "cours" }); }} />
      {n.creeLe && <p className="t3 contexte-note">Créée le {new Date(n.creeLe).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{contexte ? ` · pendant « ${contexte} »` : ""}</p>}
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
