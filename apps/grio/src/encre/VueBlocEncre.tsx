/**
 * Vue d'un bloc d'encre (J13). Moteur web commun : Pointer Events, événements regroupés et
 * prédits pour la latence. Traits validés en SVG (net à l'impression), trait en cours sur canvas.
 * Le texte du nœud n'est réécrit qu'à la fin d'un geste : une seule pile annuler/rétablir avec le texte.
 */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { COULEURS, varCouleur } from "./couleurs";
import { useRedressement } from "./redressement";
import { closeHistory } from "@tiptap/pm/history";
import { Eraser, Highlighter, Lasso, PenLine, Redo2, ScanText, Trash2, Undo2 } from "lucide-react";
import { texteDeLEncre } from "./convertir";
import { annoncer } from "../composants/Annonce";
import {
  LARGEUR, PAPIERS, boite, contour, decoder, deplacerTrait, encoder, gommer, idTrait, largeurEn,
  nettoyerLegende, selectionLasso, simplifier, toucheTrait, type BlocEncre, type Papier, type PointEncre, type Trait,
} from "@grio/core";

type Outil = "stylo" | "surligneur" | "gomme" | "lasso";

const EPAISSEURS = [{ e: 1.8, nom: "Fin" }, { e: 3, nom: "Moyen" }, { e: 5, nom: "Épais" }];
const NOMS_PAPIER: Record<Papier, string> = { blanc: "Blanc", ligne: "Ligné", quadrille: "Quadrillé", pointille: "Pointillé", seyes: "Seyès" };

/** Préférences propres à l'appareil (jamais dans la note). */
const pref = {
  get stylet() { return localStorage.getItem("grio.encre.stylet") === "1"; },
  set stylet(v: boolean) { localStorage.setItem("grio.encre.stylet", v ? "1" : "0"); },
  get doigt() { return localStorage.getItem("grio.encre.doigt") === "1"; },
  set doigt(v: boolean) { localStorage.setItem("grio.encre.doigt", v ? "1" : "0"); },
};

const alea = () => Math.random().toString(36).slice(2, 8);

const CheminTrait = memo(function CheminTrait({ t }: { t: Trait }) {
  const d = useMemo(() => contour(t), [t]);
  return <path d={d} style={{ fill: varCouleur(t.couleur) }} className={t.outil === "surligneur" ? "surligne" : undefined} />;
});

function Papier({ id, papier, hauteur }: { id: string; papier: Papier; hauteur: number }) {
  if (papier === "blanc") return null;
  const motif = `papier-${id}`;
  let contenu;
  if (papier === "ligne") contenu = <pattern id={motif} width={LARGEUR} height={45} patternUnits="userSpaceOnUse"><line x1={0} x2={LARGEUR} y1={44.5} y2={44.5} /></pattern>;
  else if (papier === "quadrille") contenu = <pattern id={motif} width={28} height={28} patternUnits="userSpaceOnUse"><path d="M28 0V28M0 28H28" /></pattern>;
  else if (papier === "pointille") contenu = <pattern id={motif} width={28} height={28} patternUnits="userSpaceOnUse"><circle cx={14} cy={14} r={1.3} className="point" /></pattern>;
  else contenu = (
    <pattern id={motif} width={45} height={45} patternUnits="userSpaceOnUse">
      {[11.25, 22.5, 33.75].map((y) => <line key={y} x1={0} x2={45} y1={y} y2={y} className="fine" />)}
      <path d="M44.5 0V45M0 44.5H45" />
    </pattern>
  );
  return <g className={`papier papier-${papier}`}><defs>{contenu}</defs><rect width={LARGEUR} height={hauteur} fill={`url(#${motif})`} /></g>;
}

export function VueBlocEncre({ node, editor, getPos }: NodeViewProps) {
  const lu = useMemo(() => decoder(node.textContent), [node]);
  const bloc: BlocEncre = lu ?? { version: 1, id: `b${alea()}`, hauteur: 420, papier: "blanc", traits: [], effaces: [] };
  // Brouillon pendant un geste (gomme, lasso) : affiché sans toucher au document.
  const [brouillon, setBrouillonEtat] = useState<BlocEncre | null>(null);
  // Copie synchrone : plusieurs événements regroupés se suivent dans un même gestionnaire.
  const brouillonRef = useRef<BlocEncre | null>(null);
  const setBrouillon = (b: BlocEncre | null) => { brouillonRef.current = b; setBrouillonEtat(b); };
  const vu = brouillon ?? bloc;

  const [outil, setOutil] = useState<Outil>("stylo");
  const [couleur, setCouleur] = useState("ink");
  const [epaisseur, setEpaisseur] = useState(EPAISSEURS[1]!.e);
  const [gommeTrait, setGommeTrait] = useState(false);
  const [doigt, setDoigt] = useState(pref.doigt);
  const [stylet, setStylet] = useState(pref.stylet);
  const [selection, setSelection] = useState<string[]>([]);
  const [legende, setLegende] = useState(bloc.legende ?? "");
  const [penSurvol, setPenSurvol] = useState(false);

  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const geste = useRef<null | {
    type: "trace" | "gomme" | "lasso" | "deplacer"; id: number; points: PointEncre[]; predits: PointEncre[];
    pression: boolean; outil: Outil; depart?: { x: number; y: number }; dx?: number; dy?: number; hauteur: number; forme?: boolean;
  }>(null);
  const redresse = useRedressement();
  const essayerForme = () => {
    const g = geste.current;
    if (g?.type !== "trace" || g.forme || g.outil === "surligneur") return null;
    return { points: g.points, poser: (r: { points: PointEncre[] }) => { g.points = r.points; g.predits = []; g.forme = true; demanderPeinture(); } };
  };
  const image = useRef(0);

  useEffect(() => setLegende(bloc.legende ?? ""), [bloc.legende]);

  /** Écrit le bloc dans le document : une transaction, donc un pas d'annulation. */
  const ecrire = (b: BlocEncre) => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos === undefined) return;
    const n = editor.state.doc.nodeAt(pos);
    if (!n) return;
    // closeHistory : chaque trait est un pas d'annulation, même tracé juste après un autre.
    const tr = closeHistory(editor.state.tr.replaceWith(pos + 1, pos + n.nodeSize - 1, editor.schema.text(encoder(b))));
    editor.view.dispatch(tr);
  };

  /** Coordonnées logiques (1000 = largeur du bloc), identiques sur tous les écrans. */
  const versBloc = (e: { clientX: number; clientY: number }) => {
    const r = surface.current!.getBoundingClientRect();
    const k = LARGEUR / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  };

  const peint = () => {
    image.current = 0;
    const c = canvas.current, g = geste.current, s = surface.current;
    if (!c || !s) return;
    const r = s.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    if (!g) return;
    const k = (r.width * dpr) / LARGEUR;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const style = getComputedStyle(s);
    if (g.type === "lasso") {
      ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = style.getPropertyValue("--accent");
      ctx.beginPath(); g.points.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
      return;
    }
    if (g.type !== "trace") return;
    const t: Trait = { id: "", outil: g.outil === "surligneur" ? "surligneur" : "stylo", couleur, e: g.outil === "surligneur" ? 14 : epaisseur, points: [] };
    const nom = varCouleur(couleur).slice(4, -1);
    ctx.strokeStyle = style.getPropertyValue(nom) || style.color;
    ctx.globalAlpha = g.outil === "surligneur" ? 0.32 : 1;
    const pts = [...g.points, ...g.predits];
    if (g.outil === "surligneur") {
      ctx.lineWidth = t.e; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
    } else {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!;
        ctx.lineWidth = largeurEn(t, (a.p + b.p) / 2);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0]!.x, pts[0]!.y, largeurEn(t, pts[0]!.p) / 2, 0, 7); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); }
    }
  };
  const demanderPeinture = () => { if (!image.current) image.current = requestAnimationFrame(peint); };

  /** Le doigt dessine-t-il ? Non dès qu'un stylet a été vu (rejet de la paume), sauf réglage. */
  const doigtDessine = !stylet || doigt;

  const pointDe = (e: PointerEvent, pression: boolean): PointEncre => {
    const { x, y } = versBloc(e);
    return { x, y, p: pression ? Math.max(0.05, e.pressure) : 0.5 };
  };

  const surAppui = (e: React.PointerEvent) => {
    const ev = e.nativeEvent;
    if (e.pointerType === "pen" && !stylet) { pref.stylet = true; setStylet(true); }
    if (e.pointerType === "touch" && !doigtDessine) return; // la main posée fait défiler
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    // Capture : le trait continue même si le stylet sort du bloc (peut échouer sur certains WebView).
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* sans capture */ }
    const boutonGomme = e.button === 5 || (e.buttons & 32) !== 0;
    const o: Outil = boutonGomme ? "gomme" : outil;
    const p = versBloc(ev);
    // Un appui dans la sélection la déplace ; ailleurs, il l'efface.
    if (selection.length && o !== "gomme") {
      const b = boite(vu.traits.filter((t) => selection.includes(t.id)));
      if (b && p.x >= b.x && p.x <= b.x + b.l && p.y >= b.y && p.y <= b.y + b.h) {
        geste.current = { type: "deplacer", id: e.pointerId, points: [], predits: [], pression: false, outil: o, depart: p, dx: 0, dy: 0, hauteur: vu.hauteur };
        return;
      }
      setSelection([]);
    }
    // Pression : seulement si le pointeur en donne une vraie (sinon épaisseur fixe).
    const pression = e.pointerType === "pen" && ev.pressure > 0 && ev.pressure !== 0.5;
    const type = o === "gomme" ? "gomme" : o === "lasso" ? "lasso" : "trace";
    geste.current = { type, id: e.pointerId, points: [pointDe(ev, pression)], predits: [], pression, outil: o, hauteur: vu.hauteur };
    if (type === "gomme") gommerEn(p.x, p.y);
    if (type === "trace") redresse.suivre(e.clientX, e.clientY, essayerForme);
    demanderPeinture();
  };

  const gommerEn = (x: number, y: number) => {
    const g = geste.current!;
    const base = brouillonRef.current ?? bloc;
    const rayon = 10;
    let change = false;
    const effaces = [...base.effaces];
    const traits: Trait[] = [];
    for (const t of base.traits) {
      if (!toucheTrait(t, x, y, rayon)) { traits.push(t); continue; }
      change = true;
      effaces.push(t.id);
      if (!gommeTrait && g.outil === "gomme") traits.push(...gommer(t, x, y, rayon, () => idTrait(Date.now(), alea())).map((m, i) => (i === 0 ? { ...m, id: idTrait(Date.now(), alea()) } : m)));
    }
    if (change) setBrouillon({ ...base, traits, effaces });
  };

  const surDeplacement = (e: React.PointerEvent) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    const ev = e.nativeEvent;
    const regroupes = ev.getCoalescedEvents?.();
    const evs = regroupes && regroupes.length ? regroupes : [ev];
    if (g.type === "gomme") { for (const c of evs) { const p = versBloc(c); gommerEn(p.x, p.y); } return; }
    if (g.type === "deplacer") {
      const p = versBloc(ev);
      g.dx = p.x - g.depart!.x; g.dy = p.y - g.depart!.y;
      setBrouillon({ ...bloc, traits: bloc.traits.map((t) => (selection.includes(t.id) ? deplacerTrait(t, g.dx!, g.dy!) : t)) });
      return;
    }
    if (g.forme) return; // forme posée : figée jusqu'au lâcher
    redresse.suivre(ev.clientX, ev.clientY, essayerForme);
    for (const c of evs) g.points.push(pointDe(c, g.pression));
    g.predits = (ev.getPredictedEvents?.() ?? []).map((c) => pointDe(c, g.pression));
    // Le bloc s'agrandit quand on écrit près du bas.
    const bas = Math.max(...evs.map((c) => versBloc(c).y));
    if (bas > g.hauteur - 70) { g.hauteur = Math.ceil((bas + 220) / 100) * 100; setBrouillon({ ...(brouillonRef.current ?? bloc), hauteur: g.hauteur }); }
    demanderPeinture();
  };

  const surFin = (e: React.PointerEvent) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    geste.current = null;
    redresse.finir();
    demanderPeinture();
    const avecBrouillon = brouillonRef.current;
    const base = avecBrouillon ?? bloc;
    setBrouillon(null);
    if (g.type === "gomme" || g.type === "deplacer") { if (avecBrouillon) ecrire({ ...base, hauteur: Math.max(base.hauteur, bloc.hauteur) }); return; }
    if (g.type === "lasso") { setSelection(selectionLasso(bloc.traits, g.points)); return; }
    if (!g.points.length) return;
    const t: Trait = {
      id: idTrait(Date.now(), alea()), outil: g.outil === "surligneur" ? "surligneur" : "stylo", couleur,
      e: g.outil === "surligneur" ? 14 : epaisseur, points: g.forme ? g.points : simplifier(g.points, 0.35),
    };
    ecrire({ ...base, hauteur: Math.max(g.hauteur, base.hauteur), traits: [...base.traits, t] });
  };

  const supprimerSelection = () => {
    ecrire({ ...bloc, traits: bloc.traits.filter((t) => !selection.includes(t.id)), effaces: [...bloc.effaces, ...selection] });
    setSelection([]);
  };
  /** Convertir en texte (J51) : la sélection du lasso, sinon tout le dessin ; le texte vient sous le dessin. */
  const [conversion, setConversion] = useState(false);
  const convertir = async () => {
    const choisis = vu.traits.filter((t) => t.outil !== "surligneur" && (!selection.length || selection.includes(t.id)));
    if (!choisis.length) { annoncer("Rien à convertir : écris d'abord au stylo."); return; }
    setConversion(true);
    try {
      const texte = await texteDeLEncre(choisis);
      if (texte === null) { annoncer("La reconnaissance d'écriture n'est pas disponible sur cet appareil."); return; }
      const lignes = texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lignes.length) { annoncer("Aucun mot reconnu. Écris un peu plus gros, en lettres détachées, puis réessaie."); return; }
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (pos === undefined) return;
      editor.chain().focus().insertContentAt(pos + node.nodeSize, lignes.map((l) => ({ type: "paragraph", content: [{ type: "text", text: l }] }))).run();
      annoncer(`Texte ajouté sous le dessin (${lignes.length} ligne${lignes.length > 1 ? "s" : ""}) : relis-le, la reconnaissance peut se tromper.`);
    } catch (e) {
      annoncer(`Reconnaissance impossible : ${e instanceof Error ? e.message : String(e)}`);
    } finally { setConversion(false); }
  };

  const supprimerBloc = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos === undefined) return;
    editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run();
  };

  const selBoite = selection.length ? boite(vu.traits.filter((t) => selection.includes(t.id))) : null;
  const surligneurs = vu.traits.filter((t) => t.outil === "surligneur");
  const encres = vu.traits.filter((t) => t.outil !== "surligneur");
  const libelle = bloc.legende || `Écriture manuscrite, ${bloc.traits.length} trait${bloc.traits.length > 1 ? "s" : ""}`;
  const choisir = (o: Outil) => { setOutil(o); if (o !== "lasso") setSelection([]); };

  return (
    <NodeViewWrapper className="bloc-encre" data-drag-handle={false}>
      {redresse.vue}
      <div className="palette-encre" role="toolbar" aria-label="Outils d'écriture">
        <div className="groupe-encre" role="group" aria-label="Outil">
          <button aria-pressed={outil === "stylo"} aria-label="Stylo" title="Stylo" onClick={() => choisir("stylo")}><PenLine className="ico" /></button>
          <button aria-pressed={outil === "surligneur"} aria-label="Surligneur" title="Surligneur" onClick={() => choisir("surligneur")}><Highlighter className="ico" /></button>
          <button aria-pressed={outil === "gomme"} aria-label={gommeTrait ? "Gomme (trait entier)" : "Gomme"} title={gommeTrait ? "Gomme : trait entier (rappuie pour gommer en partie)" : "Gomme (rappuie pour gommer des traits entiers)"}
            onClick={() => { if (outil === "gomme") setGommeTrait(!gommeTrait); else choisir("gomme"); }}>
            <Eraser className="ico" />{outil === "gomme" && gommeTrait && <span className="mini">entier</span>}
          </button>
          <button aria-pressed={outil === "lasso"} aria-label="Lasso" title="Lasso : entoure pour déplacer ou supprimer" onClick={() => choisir("lasso")}><Lasso className="ico" /></button>
        </div>
        <div className="groupe-encre couleurs" role="group" aria-label="Couleur">
          {COULEURS.map((c) => (
            <button key={c.cle} aria-pressed={couleur === c.cle} aria-label={c.nom} title={c.nom} onClick={() => { setCouleur(c.cle); if (outil === "gomme" || outil === "lasso") setOutil("stylo"); }}>
              <span className="pastille-encre" style={{ background: varCouleur(c.cle) }} />
            </button>
          ))}
        </div>
        <div className="groupe-encre" role="group" aria-label="Épaisseur">
          {EPAISSEURS.map((x) => (
            <button key={x.e} aria-pressed={epaisseur === x.e} aria-label={x.nom} title={x.nom} onClick={() => setEpaisseur(x.e)}>
              <span className="epaisseur" style={{ height: Math.round(x.e * 1.2), }} />
            </button>
          ))}
        </div>
        <div className="groupe-encre" role="group" aria-label="Historique">
          <button aria-label="Annuler" title="Annuler (Ctrl Z)" onClick={() => editor.commands.undo()}><Undo2 className="ico" /></button>
          <button aria-label="Rétablir" title="Rétablir (Ctrl Maj Z)" onClick={() => editor.commands.redo()}><Redo2 className="ico" /></button>
        </div>
        <select className="papier-choix" aria-label="Papier" value={bloc.papier} onChange={(e) => { ecrire({ ...bloc, papier: e.target.value as Papier }); }}>
          {PAPIERS.map((p) => <option key={p} value={p}>{NOMS_PAPIER[p]}</option>)}
        </select>
        {stylet && (
          <label className="doigt" title="Par défaut, avec un stylet, le doigt fait défiler et ne trace pas">
            <input type="checkbox" checked={doigt} onChange={(e) => { pref.doigt = e.target.checked; setDoigt(e.target.checked); }} />Dessiner au doigt
          </label>
        )}
        <button className="convertir-encre" onClick={() => void convertir()} disabled={conversion}
          aria-label={selection.length ? "Convertir la sélection en texte" : "Convertir l'écriture en texte"}
          title={selection.length ? "Convertir la sélection en texte (à relire)" : "Convertir l'écriture en texte, sous le dessin (à relire). Entoure au lasso pour une partie seulement."}>
          <ScanText className="ico" /><span>{conversion ? "Lecture…" : "En texte"}</span>
        </button>
        <button className="supprimer" aria-label="Supprimer ce dessin" title="Supprimer ce dessin" onClick={supprimerBloc}><Trash2 className="ico" /></button>
      </div>

      <div ref={surface} className={`surface-encre outil-${outil}`} role="img" aria-label={libelle}
        style={{ aspectRatio: `${LARGEUR} / ${vu.hauteur}`, touchAction: penSurvol || doigtDessine ? "none" : "pan-y" }}
        onPointerDown={surAppui} onPointerMove={surDeplacement} onPointerUp={surFin} onPointerCancel={surFin}
        onPointerEnter={(e) => { if (e.pointerType === "pen") setPenSurvol(true); }}
        onPointerLeave={(e) => { if (e.pointerType === "pen") setPenSurvol(false); }}>
        <svg viewBox={`0 0 ${LARGEUR} ${vu.hauteur}`} aria-hidden="true">
          <Papier id={bloc.id} papier={vu.papier} hauteur={vu.hauteur} />
          <g className="couche-surligneur">{surligneurs.map((t) => <CheminTrait key={t.id} t={t} />)}</g>
          <g>{encres.map((t) => <CheminTrait key={t.id} t={t} />)}</g>
          {selBoite && <rect className="selection-encre" x={selBoite.x - 6} y={selBoite.y - 6} width={selBoite.l + 12} height={selBoite.h + 12} rx={6} />}
        </svg>
        <canvas ref={canvas} aria-hidden="true" />
        {selBoite && (
          <div className="actions-selection" style={{ left: `${((selBoite.x) / LARGEUR) * 100}%`, top: `${((selBoite.y + selBoite.h + 14) / vu.hauteur) * 100}%` }}>
            <span className="t3">{selection.length} trait{selection.length > 1 ? "s" : ""} · glisse pour déplacer</span>
            <button className="btn discret" onClick={supprimerSelection}>Supprimer</button>
          </div>
        )}
      </div>
      <input className="legende-encre" value={legende} maxLength={300} aria-label="Légende du dessin"
        placeholder="Légende (facultatif) : lue par les lecteurs d'écran et l'assistant"
        onChange={(e) => setLegende(e.target.value)}
        onBlur={() => { const l = nettoyerLegende(legende); if (l !== (bloc.legende ?? "")) { const { legende: _x, ...reste } = bloc; ecrire(l ? { ...reste, legende: l } : reste); } }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
    </NodeViewWrapper>
  );
}
