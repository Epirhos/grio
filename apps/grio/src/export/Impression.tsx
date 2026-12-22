/**
 * Rendu d'impression (PDF) : notes en lecture seule avec les mêmes extensions que l'éditeur
 * (formules, tableaux, encre vectorielle), page de garde pour un cours. Aucune ressource distante.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { annoncer } from "../composants/Annonce";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Markdown } from "@tiptap/markdown";
import { titreDeNote } from "@grio/core";
import { extensionsFormules } from "../formules/extension";
import { CodeEtEncre } from "../encre/extension";
import { ImagePiece } from "../pieces/extension";
import { Highlight } from "@tiptap/extension-highlight";
import { LienNote } from "../composants/LienNote";
import type { NoteBrouillon } from "../etat/types";
import { jourLong } from "../donnees/temps";
import { texteImprime, type OptionsExport } from "./exporter";

interface Travail { notes: NoteBrouillon[]; toutes: NoteBrouillon[]; options: OptionsExport; cours?: string }
let travail: Travail | null = null;
const abonnes = new Set<() => void>();
const changer = (t: Travail | null) => { travail = t; abonnes.forEach((f) => f()); };

/** Lance l'impression (la boîte du système propose « Enregistrer en PDF »). */
/** Attendre les photos du coffre (5 s au plus) : elles se chargent en différé. */
function photosChargees(): Promise<void> {
  const fin = Date.now() + 5000;
  return new Promise((r) => {
    const voir = () => {
      const enCours = document.querySelectorAll(".impression .image-piece[aria-busy='true'], .impression .image-piece img:not([src])");
      const pas = Array.from(document.querySelectorAll<HTMLImageElement>(".impression .image-piece img[src]")).some((i) => !i.complete);
      if ((!enCours.length && !pas) || Date.now() > fin) r(); else window.setTimeout(voir, 100);
    };
    voir();
  });
}

export function imprimer(t: Travail) { changer(t); }

function NoteImprimee({ note, toutes, options }: { note: NoteBrouillon; toutes: NoteBrouillon[]; options: OptionsExport }) {
  const editeur = useEditor({
    editable: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false }, codeBlock: false }),
      CodeEtEncre,
      ImagePiece,
      Highlight,
      ...extensionsFormules(() => {}),
      TaskList,
      TaskItem.configure({ nested: true }),
      Markdown,
      LienNote.configure({
        titreDe: (cible) => {
          const n = toutes.find((x) => x.id === cible) ?? toutes.find((x) => titreDeNote(x).toLowerCase() === cible.toLowerCase());
          return n ? { id: n.id, titre: titreDeNote(n) } : undefined;
        },
        ouvrir: () => {},
      }),
    ],
    content: texteImprime(note, options),
    contentType: "markdown",
    editorProps: { attributes: { class: "editeur riche" } },
  });
  return (
    <article className="note-imprimee">
      {/* Pas de doublon si la note commence déjà par son titre. */}
      {note.titre.trim() && !note.texte.trimStart().toLowerCase().startsWith(`# ${note.titre.trim().toLowerCase()}`) && <h1 className="titre-imprime">{note.titre}</h1>}
      <EditorContent editor={editeur} />
    </article>
  );
}

export function Impression() {
  const t = useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => travail);
  useEffect(() => {
    if (!t) return;
    document.body.classList.add("impression-en-cours");
    let fini = false;
    const finir = () => { if (fini) return; fini = true; document.body.classList.remove("impression-en-cours"); changer(null); };
    window.addEventListener("afterprint", finir, { once: true });
    // Nom proposé pour le PDF : celui du cours ou de la note.
    const titreAvant = document.title;
    const titre = t.cours ?? (t.notes.length === 1 ? titreDeNote(t.notes[0]!) : "Notes");
    document.title = titre;
    const fin = () => { document.title = titreAvant; finir(); };
    // Android : le service d'impression tourne dans une autre activité ; on garde la page prête
    // jusqu'au retour dans Grio (sinon il imprimerait la page normale).
    const android = /android/i.test(navigator.userAgent);
    let parti = false;
    const visibilite = () => { if (document.hidden) parti = true; else if (parti) fin(); };
    if (android) document.addEventListener("visibilitychange", visibilite);
    // Laisser KaTeX et l'encre se rendre, puis imprimer.
    const id = window.setTimeout(() => {
      void Promise.all([document.fonts.ready, photosChargees()]).then(() => {
        if (android) {
          invoke("plugin:impression|imprimer", { titre }).catch(() => { annoncer("L'impression n'est pas disponible sur cet appareil."); fin(); });
          window.setTimeout(() => { if (!parti) fin(); }, 15_000);
        } else { window.print(); window.setTimeout(fin, 500); }
      });
    }, 400);
    return () => { window.clearTimeout(id); window.removeEventListener("afterprint", finir); document.removeEventListener("visibilitychange", visibilite); };
  }, [t]);
  if (!t) return null;
  return createPortal(
    <div className="impression" aria-hidden="true">
      {t.cours && (
        <section className="page-garde">
          <h1>{t.cours}</h1>
          {t.options.nom?.trim() && <p className="nom-eleve">{t.options.nom.trim()}</p>}
          <p className="t3">{jourLong(new Date().toISOString().slice(0, 10))}</p>
          <ol className="sommaire">{t.notes.map((n) => <li key={n.id}>{titreDeNote(n)}</li>)}</ol>
        </section>
      )}
      {t.notes.map((n) => <NoteImprimee key={n.id} note={n} toutes={t.toutes} options={t.options} />)}
    </div>,
    document.body,
  );
}
