import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { lireFichiers, useChoixFichiers } from "../import/importer";
import { depotNote } from "../import/Depot";
import { blocDocument } from "../editeur/Document";
import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extension-placeholder";
import { BookA, BookOpen, Camera, ChartColumn, CircleHelp, Highlighter, Download, Globe, Heading2, Italic, LayoutDashboard, Link2, List, Lock, LockOpen, NotebookPen, Signature, Sigma, Strikethrough, Table2, Underline, Trash2, ListChecks, FileUp } from "lucide-react";
import { Outil, BarreTableau, insererGraphique } from "../editeur/Outils";
import { FormulesTableau } from "../editeur/tableur";
import { ApercuPlanche, Planche } from "../planche/Planche";
import { extensionsFormules, proteger, type OuvrirFormule } from "../formules/extension";
import { EditeurFormule } from "../formules/EditeurFormule";
import { ouvrirSources, sourcesDisponible } from "../sources/etat";
import { TexteFormules } from "../formules/TexteFormules";
import { DialogueExport } from "../export/DialogueExport";
import { blocVide, encoder, idTrait, questionsDe, titreDeNote, type Papier } from "@grio/core";
import { CodeEtEncre, LANGUE_ENCRE } from "../encre/extension";
import { ImagePiece } from "../pieces/extension";
import { Highlight } from "@tiptap/extension-highlight";
import { BulleSurlignage, ListeSurlignages, surlignageEn, type Surlignage } from "../surlignage/Surlignage";
import { altPhoto, blocTexteReconnu, cheminPiece, enregistrerPiece, ErreurImage, ocrAuto, preparerImage, reconnaitreTexte } from "../pieces/pieces";
import { annoncer } from "../composants/Annonce";
import { closeHistory } from "@tiptap/pm/history";
import { TermesLexique, cleTermes } from "../composants/TermesLexique";
import { BulleDefinition, type Bulle } from "../composants/BulleDefinition";
import { BandeauReformuler, Reformuler, aProposer } from "../composants/Reformuler";
import { useLexique } from "../etat/lexique";
import { RangerDans } from "../composants/RangerDans";
import { LienNote } from "../composants/LienNote";
import { ChoixNote } from "../composants/ChoixNote";
import { Pastille } from "../composants/communs";
import { nouvelId, useEtat } from "../etat/magasin";
import { useIndex } from "../etat/index";
import { estActivite } from "../etat/types";
import type { Aller } from "../navigation";
import { CompteurMots, signalerCollage } from "../ecriture/ecriture";
import { BoutonMicro } from "../voix/BoutonMicro";

/** Où ouvrir le choix de note : « Lier » (sélection) ou raccourci « [[ » (plage à remplacer). */
type Liaison = { de: number; a: number; requete: string; position?: { x: number; y: number } };

/**
 * Éditeur riche (titres, listes, gras, code…) écrit en Markdown : le fichier
 * du coffre reste lisible hors de Grio. Raccourcis Markdown : « # », « - », « 1. », « > », « ``` ».
 * Liens entre notes : bouton « Lier » (sélection, stylet) ou « [[ » (ADR 0006).
 */
function Editeur({ id, texte, changer, aller, reformuler }: { id: string; texte: string; changer: (md: string) => void; aller: Aller; reformuler?: (() => void) | undefined }) {
  const { etat, envoyer } = useEtat();
  const index = useIndex();
  const lexique = useLexique();
  const [liaison, setLiaison] = useState<Liaison | null>(null);
  const [bulle, setBulle] = useState<Bulle | null>(null);
  const [surligne, setSurligne] = useState<Surlignage | null>(null);
  const [version, setVersion] = useState(0);
  // Les options du nœud lisent toujours l'état le plus récent.
  const courant = useRef({ index, etat });
  courant.current = { index, etat };
  const masques = etat.lexiqueMasque;
  const cles = useCallback(() => lexique.clesPour(id, new Set(masques ?? [])), [lexique, id, masques]);
  const clesRef = useRef(cles);
  clesRef.current = cles;
  const editeurRef = useRef<Editor | null>(null);

  const creerNote = (titre: string) => {
    const nid = nouvelId();
    const maintenant = new Date().toISOString();
    const source = courant.current.etat.notes.find((n) => n.id === id);
    envoyer({ type: "creer_note", note: { id: nid, titre, texte: "", modifieLe: maintenant, creeLe: maintenant, ...(source?.espaceId ? { espaceId: source.espaceId } : {}) } });
    return nid;
  };

  /** Photo du tableau (J26) : enregistrée, insérée, puis texte reconnu sur l'appareil, en trois gestes annulables. */
  const [lecture, setLecture] = useState(false);
  const champPhoto = useRef<HTMLInputElement>(null);
  const photoRef = useRef<(f: Blob) => Promise<void>>(async () => {});
  photoRef.current = async (f: Blob) => {
    const ed = editeurRef.current;
    if (!ed) return;
    let id: string;
    try { id = await enregistrerPiece(await preparerImage(f)); }
    catch (e) { annoncer(e instanceof ErreurImage ? e.message : "La photo n'a pas pu être enregistrée."); return; }
    const src = cheminPiece(id);
    ed.chain().focus().insertContent([{ type: "image", attrs: { src, alt: altPhoto() } }, { type: "paragraph" }]).run();
    if (!ocrAuto()) return;
    setLecture(true);
    try {
      const texte = await reconnaitreTexte(id);
      if (texte === null) { annoncer("Photo gardée. La lecture du texte n'est pas disponible sur cet appareil."); return; }
      const md = blocTexteReconnu(texte);
      if (!md) { annoncer("Photo gardée. Aucun texte lisible trouvé."); return; }
      const e2 = editeurRef.current;
      if (!e2 || e2.isDestroyed) return;
      // Juste sous la photo, en un geste séparé (Ctrl Z retire le texte, pas la photo).
      let apres = -1;
      e2.state.doc.descendants((n, pos) => { if (n.type.name === "image" && n.attrs.src === src) apres = pos + n.nodeSize; });
      if (apres < 0) return;
      e2.view.dispatch(closeHistory(e2.state.tr));
      const doc = e2.markdown?.parse(md);
      if (doc?.content) e2.chain().insertContentAt(apres, doc.content).run();
    } catch { annoncer("Photo gardée. La lecture du texte a échoué."); }
    finally { setLecture(false); }
  };

  const [formule, setFormule] = useState<Parameters<OuvrirFormule>[0] | null>(null);
  const ouvrirFormule = useRef<OuvrirFormule>(() => {});
  ouvrirFormule.current = setFormule;
  const [dansTableau, setDansTableau] = useState(false);

  const editeur = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true }, codeBlock: false }),
      CodeEtEncre,
      ImagePiece,
      FormulesTableau,
      Highlight.configure({ multicolor: false }),
      ...extensionsFormules((f) => ouvrirFormule.current(f)),
      TaskList,
      TaskItem.configure({ nested: true }),
      Markdown,
      TermesLexique.configure({ cles: () => clesRef.current() }),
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
    editorProps: {
      // Clic ou tap dans un surlignage (sans sélection) : bulle « En faire une question ».
      handleClick: (_vue, pos) => {
        const ed2 = editeurRef.current;
        if (!ed2 || !ed2.state.selection.empty) return false;
        const s = surlignageEn(ed2, pos);
        setSurligne(s && pos > s.de && pos < s.a ? s : null);
        return false;
      },
      attributes: { class: "editeur riche", "aria-label": "Contenu de la note" },
      // Coller une image (capture d'écran, photo) : elle devient une photo du coffre.
      handlePaste: (_vue, ev) => {
        const f = Array.from(ev.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
        if (!f) { signalerCollage(id, ev.clipboardData?.getData("text/plain") ?? ""); return false; }
        void photoRef.current(f);
        return true;
      },
    },
    onCreate: ({ editor }) => proteger(editor),
    onSelectionUpdate: ({ editor }) => setDansTableau(editor.isActive("table")),
    onUpdate: ({ editor }) => {
      changer(editor.getMarkdown());
      setVersion((v) => v + 1);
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

  // Le lexique a changé (définition ailleurs, terme masqué) : recalculer les soulignements.
  const signature = cles().join("|");

  // Citation venue de Sources (J20) : insérée là où est le curseur, puis un paragraphe vide.
  useEffect(() => {
    if (!editeur) return;
    const inserer = (e: Event) => {
      const md = (e as CustomEvent<string>).detail;
      if (typeof md !== "string") return;
      const doc = editeur.markdown?.parse(md);
      if (doc?.content) editeur.chain().focus().insertContent([...doc.content, { type: "paragraph" }]).run();
    };
    window.addEventListener("grio:inserer-markdown", inserer);
    return () => window.removeEventListener("grio:inserer-markdown", inserer);
  }, [editeur]);
  useEffect(() => {
    if (editeur && !editeur.isDestroyed) editeur.view.dispatch(editeur.state.tr.setMeta(cleTermes, true));
  }, [signature, editeur]);

  /**
   * Bulle de définition. Souris : survol. Doigt : appui. Stylet : appui long seulement,
   * pour qu'écrire sur un terme n'ouvre jamais la bulle.
   */
  const minuterie = useRef<number>(0);
  const surBulle = useRef(false);
  const ouvrirBulle = (cible: Element) => {
    const cle = cible.getAttribute("data-cle");
    const defs = cle ? lexique.tous.get(cle) : undefined;
    if (!cle || !defs?.length) return;
    const r = cible.getBoundingClientRect();
    setBulle({ cle, defs, x: r.left, y: r.bottom + 6 });
  };
  const terme = (e: React.PointerEvent) => (e.target as Element).closest?.(".terme");
  const evenements = {
    onPointerOver: (e: React.PointerEvent) => {
      const t = terme(e);
      if (e.pointerType !== "mouse" || !t) return;
      window.clearTimeout(minuterie.current);
      minuterie.current = window.setTimeout(() => ouvrirBulle(t), 350);
    },
    onPointerOut: (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse" || !terme(e)) return;
      window.clearTimeout(minuterie.current);
      minuterie.current = window.setTimeout(() => { if (!surBulle.current) setBulle(null); }, 250);
    },
    onPointerDown: (e: React.PointerEvent) => {
      const t = terme(e);
      window.clearTimeout(minuterie.current);
      if (!t || e.pointerType === "mouse") return;
      if (e.pointerType === "touch") { ouvrirBulle(t); return; }
      minuterie.current = window.setTimeout(() => ouvrirBulle(t), 550);
    },
    onPointerUp: (e: React.PointerEvent) => { if (e.pointerType === "pen") window.clearTimeout(minuterie.current); },
    onPointerMove: (e: React.PointerEvent) => { if (e.pointerType === "pen" && e.pressure > 0) window.clearTimeout(minuterie.current); },
  };

  /** Bouton « Écrire à la main » (J13) : un bloc d'encre sous le paragraphe courant. */
  const ecrireALaMain = () => {
    if (!editeur) return;
    const { $from } = editeur.state.selection;
    const apres = $from.depth > 0 ? $from.after(1) : editeur.state.doc.content.size;
    const papier: Papier = courant.current.etat.identite?.papier ?? "ligne";
    const texteBloc = encoder(blocVide(`b${idTrait(Date.now(), Math.random().toString(36).slice(2, 6))}`, papier));
    editeur.view.dispatch(closeHistory(editeur.state.tr));
    editeur.chain()
      .insertContentAt(apres, [{ type: "codeBlock", attrs: { language: LANGUE_ENCRE }, content: [{ type: "text", text: texteBloc }] }, { type: "paragraph" }])
      .run();
  };

  /**
   * Bouton « Définir » (N5). Avec une sélection (le terme) : une ligne « Terme := » est ajoutée
   * sous le paragraphe, curseur prêt pour la définition. Sans sélection : la ligne courante
   * devient le terme.
   */
  const definir = () => {
    if (!editeur) return;
    const { $from, from, to, empty } = editeur.state.selection;
    const texteBloc = $from.parent.textContent;
    if (texteBloc.includes(":=")) return;
    if (empty) {
      const fin = $from.end();
      if (!texteBloc.trim()) { editeur.chain().focus().insertContent("Terme := ").setTextSelection({ from: $from.pos, to: $from.pos + 5 }).run(); return; }
      editeur.chain().focus().insertContentAt(fin, " := ").setTextSelection(fin + 4).run();
      return;
    }
    const mot = editeur.state.doc.textBetween(from, to, " ").trim();
    const apres = $from.depth > 0 ? $from.after($from.depth) : to;
    editeur.chain().focus()
      .insertContentAt(apres, { type: "paragraph", content: [{ type: "text", text: `${mot} := ` }] })
      .setTextSelection(apres + 1 + mot.length + 4)
      .run();
  };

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

  // Import dans la note ouverte (J49) : le texte du fichier s'insère au curseur.
  const recevoirLus = (lus: Awaited<ReturnType<typeof lireFichiers>>) => {
    for (const l of lus) {
      if (l.erreur) { annoncer(`${l.nom} : ${l.erreur}`); continue; }
      // PDF, Word : le document est joint (carte, à ouvrir à côté) ; son texte s'ajoute à la demande.
      if (l.document) { editeur?.chain().focus().insertContent([blocDocument(l.document), { type: "paragraph" }]).run(); annoncer(`« ${l.nom} » joint à la note. « Ouvrir à côté » pour le lire, « Texte dans la note » pour l'utiliser.`); continue; }
      if (!l.r?.texte.trim()) { annoncer(`${l.nom} : ${l.r?.avertissement ?? "rien à importer."}`); continue; }
      window.dispatchEvent(new CustomEvent("grio:inserer-markdown", { detail: `## ${l.r.titre}\n\n${l.r.texte}` }));
      annoncer(`« ${l.nom} » importé dans la note.`);
    }
  };
  const importFichier = useChoixFichiers(recevoirLus, false);
  // Glisser-déposer (J51) : tant que la note est ouverte, les fichiers lâchés sur la fenêtre viennent ici.
  const recevoirRef = useRef(recevoirLus);
  recevoirRef.current = recevoirLus;
  useEffect(() => {
    const recevoir = async (fs: File[]) => {
      for (const f of fs.filter((x) => x.type.startsWith("image/"))) await photoRef.current(f);
      const autres = fs.filter((x) => !x.type.startsWith("image/"));
      if (autres.length) recevoirRef.current(await lireFichiers(autres));
    };
    depotNote.recevoir = recevoir;
    return () => { if (depotNote.recevoir === recevoir) depotNote.recevoir = null; };
  }, []);
  // État des boutons (gras, souligné…) : recalculé à chaque changement de sélection.
  const marques = useEditorState({
    editor: editeur,
    selector: ({ editor: e }) => ({
      gras: !!e?.isActive("bold"), italique: !!e?.isActive("italic"), souligne: !!e?.isActive("underline"), barre: !!e?.isActive("strike"),
      surligne: !!e?.isActive("highlight"), intertitre: !!e?.isActive("heading", { level: 2 }), liste: !!e?.isActive("bulletList"), coches: !!e?.isActive("taskList"),
    }),
  }) ?? { gras: false, italique: false, souligne: false, barre: false, surligne: false, intertitre: false, liste: false, coches: false };

  return (
    <>
      <div className="barre-editeur" role="toolbar" aria-label="Outils de la note">
        <div className="groupe-outils" role="group" aria-label="Texte">
          <Outil tip="Gras" touches="Ctrl B" actif={marques.gras} faire={() => editeur?.chain().focus().toggleBold().run()}><b className="glyphe">G</b></Outil>
          <Outil tip="Italique" touches="Ctrl I" actif={marques.italique} faire={() => editeur?.chain().focus().toggleItalic().run()}><Italic className="ico" /></Outil>
          <Outil tip="Souligné" touches="Ctrl U" actif={marques.souligne} faire={() => editeur?.chain().focus().toggleUnderline().run()}><Underline className="ico" /></Outil>
          <Outil tip="Barré" touches="Ctrl Maj S" actif={marques.barre} faire={() => editeur?.chain().focus().toggleStrike().run()}><Strikethrough className="ico" /></Outil>
          <Outil tip="Surligner (touche un surlignage pour en faire une question)" touches="Ctrl Maj H" actif={marques.surligne} faire={() => editeur?.chain().focus().toggleHighlight().run()}><Highlighter className="ico" /></Outil>
          <Outil tip="Intertitre" touches="Ctrl Alt 2" actif={marques.intertitre} faire={() => editeur?.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="ico" /></Outil>
          <Outil tip="Liste" actif={marques.liste} faire={() => editeur?.chain().focus().toggleBulletList().run()}><List className="ico" /></Outil>
          <Outil tip="Liste à cocher" touches="[ ] + espace" actif={marques.coches} faire={() => editeur?.chain().focus().toggleTaskList().run()}><ListChecks className="ico" /></Outil>
        </div>
        <div className="groupe-outils" role="group" aria-label="Apprendre">
          <Outil tip="Question : sélectionne la réponse, écris la question au-dessus" libelle="Question" faire={question}><CircleHelp className="ico" /></Outil>
          <Outil tip="Lier à une note : sélectionne un mot, ou tape [[" libelle="Lier" faire={lier}><Link2 className="ico" /></Outil>
          <Outil tip="Définir un terme : sa définition apparaîtra partout où il est écrit" faire={definir}><BookA className="ico" /></Outil>
        </div>
        <div className="groupe-outils" role="group" aria-label="Insérer">
          <Outil tip="Écrire à la main (stylet, doigt ou souris)" faire={ecrireALaMain}><Signature className="ico" /></Outil>
          <Outil tip={lecture ? "Lecture du texte…" : "Photo du tableau : le texte est lu sur l'appareil"} faire={() => champPhoto.current?.click()} desactive={lecture}><Camera className="ico" /></Outil>
          <Outil tip="Tableau (Tab pour changer de cellule)" faire={() => editeur?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 className="ico" /></Outil>
          <Outil tip="Graphique : barres, courbe, camembert ou nuage (depuis un tableau ou des données écrites)" faire={() => editeur && insererGraphique(editeur)}><ChartColumn className="ico" /></Outil>
          <Outil tip="Formule mathématique, ou tape $x^2$" touches="Ctrl M" faire={() => {
            if (!editeur) return;
            const { from, to } = editeur.state.selection;
            setFormule({ latex: editeur.state.doc.textBetween(from, to, " "), bloc: false, pos: null });
          }}><Sigma className="ico" /></Outil>
          <Outil tip={importFichier.lecture ? "Lecture du fichier…" : "Joindre un PDF ou un Word (à lire à côté), ou importer un Markdown, un texte ou un CSV (en tableau)"} faire={importFichier.ouvrir} desactive={importFichier.lecture}><FileUp className="ico" /></Outil>
          {importFichier.element}
          {sourcesDisponible() && <Outil tip="Sources : lire un site à côté et citer un passage" faire={() => ouvrirSources()}><Globe className="ico" /></Outil>}
          <input ref={champPhoto} type="file" accept="image/*" capture="environment" hidden aria-hidden="true"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void photoRef.current(f); }} />
        </div>
        <div className="groupe-outils" role="group" aria-label="Voix">
          <BoutonMicro multiligne avant={() => { if (!editeur) return ""; const { from } = editeur.state.selection; return editeur.state.doc.textBetween(Math.max(0, from - 200), from, "\n"); }}
            champ={() => editeur?.view.dom ?? null}
            inserer={(t) => {
              if (!editeur) return;
              const { from } = editeur.state.selection;
              const avant = editeur.state.doc.textBetween(Math.max(0, from - 1), from, "\n");
              const morceaux = t.split("\n");
              const contenu: Array<{ type: string; text?: string }> = [];
              morceaux.forEach((m, i) => { if (i) contenu.push({ type: "hardBreak" }); if (m) contenu.push({ type: "text", text: m }); });
              if (avant && !/\s$/.test(avant) && !/^[,.…)]/.test(t)) contenu.unshift({ type: "text", text: " " });
              editeur.chain().focus().insertContent(contenu).run();
            }} />
        </div>
        {reformuler && <button className="btn discret" onMouseDown={(e) => e.preventDefault()} onClick={reformuler} data-tip="Résumer ce cours de mémoire, puis comparer avec la note">
          <NotebookPen className="ico" />Reformuler
        </button>}
      </div>
      {dansTableau && editeur && <BarreTableau ed={editeur} />}
      <div {...evenements}><EditorContent editor={editeur} /></div>
      {formule && editeur && (
        <EditeurFormule initiale={formule.latex} bloc={formule.bloc} fermer={() => { setFormule(null); editeur.commands.focus(); }}
          {...(formule.pos !== null ? { supprimer: () => {
            const pos = formule.pos!;
            if (formule.bloc) editeur.chain().deleteBlockMath({ pos }).focus().run(); else editeur.chain().deleteInlineMath({ pos }).focus().run();
            setFormule(null);
          } } : {})}
          valider={(latex, bloc) => {
            const c = editeur.chain();
            if (formule.pos === null) {
              (bloc ? c.insertBlockMath({ latex }) : c.insertInlineMath({ latex })).focus().run();
            } else if (bloc === formule.bloc) {
              (bloc ? c.updateBlockMath({ latex, pos: formule.pos }) : c.updateInlineMath({ latex, pos: formule.pos })).focus().run();
            } else {
              const pos = formule.pos;
              (formule.bloc ? c.deleteBlockMath({ pos }) : c.deleteInlineMath({ pos }));
              (bloc ? c.insertBlockMath({ latex, pos }) : c.insertInlineMath({ latex, pos })).focus().run();
            }
            setFormule(null);
          }} />
      )}
      {surligne && editeur && <BulleSurlignage ed={editeur} s={surligne} fermer={() => setSurligne(null)} />}
      {editeur && <ListeSurlignages ed={editeur} version={version} />}
      {bulle && <BulleDefinition bulle={bulle} aller={aller} fermer={() => setBulle(null)} garder={(g) => { surBulle.current = g; if (!g) setBulle(null); }} />}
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
  if (!retro.length && !sortants.length) return null;
  const note = (nid: string) => etat.notes.find((n) => n.id === nid);
  return (
    <section className="bloc liens-note" id="liens-note" aria-label="Liens">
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
  const [reformule, setReformule] = useState(false);
  const [exporter, setExport] = useState(false);
  const [planche, setPlanche] = useState(false);
  const [lecture, setLecture] = useState(false);
  useEffect(() => {
    if (!lecture) return;
    // Échap quitte la lecture (pas la note).
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setLecture(false); } };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [lecture]);

  if (!n) return <div className="page"><p className="vide">Cette note n'existe plus.</p></div>;
  const e = etat.espaces.find((x) => x.id === n.espaceId);
  const questions = questionsDe(n.texte);
  const contexte = n.creneauId ? etat.creneaux.find((c) => c.id === n.creneauId)?.titre : undefined;
  if (reformule) return <div className="page"><Reformuler note={n} {...(e ? { nomCours: e.nom } : {})} fermer={() => setReformule(false)} /></div>;
  const coursNote = e && !estActivite(e);

  return (
    <div className={`page${lecture ? " mode-lecture" : ""}`}>
      {lecture && <div className="barre-lecture"><span className="t3">Lecture</span><button className="btn" onClick={() => setLecture(false)}>Quitter la lecture</button></div>}
      <p className="fil">
        <button onClick={() => aller({ nom: "classeur", onglet: e && estActivite(e) ? "activites" : "cours" })}>Classeur</button> /
        {e ? <button onClick={() => aller({ nom: "espace", id: e.id })}>{e.nom}</button> : <span> À ranger</span>}
        <button className={`privee${n.privee ? " active" : ""}`} aria-pressed={!!n.privee}
          title={n.privee ? "Privée : jamais transmise à un assistant IA" : "Marquer privée : jamais transmise à un assistant IA"}
          onClick={() => envoyer({ type: "note_privee", id, privee: !n.privee })}>
          {n.privee ? <Lock className="ico" /> : <LockOpen className="ico" />}{n.privee ? "Privée" : "Rendre privée"}
        </button>
        <button className="privee" onClick={() => setLecture(true)} title="Lire sans les outils (Échap pour revenir)"><BookOpen className="ico" />Lire</button>
        <button className="privee" onClick={() => setExport(true)} title="PDF ou Markdown"><Download className="ico" />Exporter</button>
        <button className="privee" onClick={() => setPlanche(true)} title="Surface libre pour relier tes idées"><LayoutDashboard className="ico" />Planche</button>
      </p>
      {planche && <Planche noteId={id} aller={aller} fermer={() => setPlanche(false)} />}
      {n.sourceWeb && (
        <p className="contenu-tiers">
          <span className="badge">Contenu tiers</span> Copie pour ton usage personnel, à citer si tu la reprends.
          {sourcesDisponible() && <button className="lien" onClick={() => ouvrirSources(n.sourceWeb!)}>Rouvrir la page</button>}
        </p>
      )}
      <RangerDans note={n} />
      {exporter && <DialogueExport notes={[n]} fermer={() => setExport(false)} />}
      {coursNote && aProposer(etat, n) && <BandeauReformuler note={n} commencer={() => setReformule(true)} />}
      {e?.objectif?.unite === "mots" && <CompteurMots texte={n.texte} />}
      <input className="titre-note" value={n.titre} placeholder="Titre (facultatif : Grio le remplit en quittant la note)" aria-label="Titre de la note" onChange={(ev) => envoyer({ type: "maj_note", id, titre: ev.target.value })} />
      <Editeur key={id} id={id} texte={n.texte} aller={aller} reformuler={coursNote && n.texte.trim().length >= 120 ? () => setReformule(true) : undefined} changer={(texte) => {
        envoyer({ type: "maj_note", id, texte });
        // Écrire = accepter le cours proposé.
        if (n.propose && n.espaceId) envoyer({ type: "ranger_note", id, espaceId: n.espaceId });
      }} />
      <ApercuPlanche noteId={id} ouvrir={() => setPlanche(true)} />
      <Liens id={id} aller={aller} />
      {questions.length > 0 && (
        <section className="bloc">
          <span className="etiquette">Questions de cette note · à réviser</span>
          <div className="lignes">{questions.map((q, i) => <div key={i} className="ligne"><TexteFormules texte={q} /></div>)}</div>
        </section>
      )}
      <PiedNote id={id} creeLe={n.creeLe} contexte={contexte}
        supprimer={() => { envoyer({ type: "supprimer_note", id }); aller(e ? { nom: "espace", id: e.id } : { nom: "classeur", onglet: "cours" }); }} />
    </div>
  );
}

/**
 * Pied de note fixe (J48) : deux lignes au plus, toujours visibles.
 * Ligne 1 : les liens (ou comment en créer). Ligne 2 : création · supprimer.
 */
function PiedNote({ id, creeLe, contexte, supprimer }: { id: string; creeLe?: string | undefined; contexte?: string | null | undefined; supprimer: () => void }) {
  const index = useIndex();
  const [confirmer, setConfirmer] = useState(false);
  const nr = index.retroliens(id).length, ns = index.sortants(id).length;
  return (
    <footer className="pied-note" aria-label="Pied de la note">
      <p className="ligne-pied">
        {nr + ns === 0
          ? <span className="t3">Aucun lien · sélectionne un mot puis « Lier », ou tape [[</span>
          : <button className="btn discret lien-pied" onClick={() => document.getElementById("liens-note")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {nr > 0 && `${nr} renvoi${nr > 1 ? "s" : ""} ici`}{nr > 0 && ns > 0 && " · "}{ns > 0 && `${ns} lien${ns > 1 ? "s" : ""} vers d'autres notes`}</button>}
      </p>
      <p className="ligne-pied">
        <span className="t3">{creeLe ? `Créée le ${new Date(creeLe).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}${contexte ? ` · pendant « ${contexte} »` : ""}` : ""}</span>
        {confirmer ? (
          <span className="confirmer-pied"><span className="t3">Supprimer le fichier du coffre ?</span>
            <button className="btn discret" onClick={supprimer}>Supprimer</button><button className="btn discret" onClick={() => setConfirmer(false)}>Garder</button></span>
        ) : <button className="btn discret supprimer-pied" onClick={() => setConfirmer(true)}><Trash2 className="ico" />Supprimer la note</button>}
      </p>
    </footer>
  );
}
