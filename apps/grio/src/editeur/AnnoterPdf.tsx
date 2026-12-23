/**
 * Annoter un PDF au stylet (J51, ADR 0048).
 * pdf.js dessine les pages (sur l'appareil, sans réseau) ; une couche d'encre par page, au même format
 * que les dessins des notes (BlocEncre), garde les annotations dans la note. Le PDF n'est jamais modifié.
 * Doigt = défiler ; stylet ou souris = écrire. Chargé à la demande : pdf.js ne pèse pas sur l'ouverture de Grio.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import * as pdfjs from "pdfjs-dist";
// Le travailleur est empaqueté par Vite (fichier .js de l'app) : même origine, rien à autoriser dans la CSP.
import TravailleurPdf from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import { Eraser, Highlighter, PenLine, Undo2, X } from "lucide-react";
import { contour, decoder, encoder, idTrait, LARGEUR, simplifier, toucheTrait, type BlocEncre, type PointEncre, type Trait } from "@grio/core";
import { COULEURS, varCouleur } from "../encre/couleurs";
import type { DocumentJoint } from "../sources/etat";

let travailleur: Worker | null = null;
/** Un seul travailleur pour toute la session, créé à la première ouverture. */
function preparerPdf() { if (!travailleur) { travailleur = new TravailleurPdf(); pdfjs.GlobalWorkerOptions.workerPort = travailleur; } }

type Outil = "stylo" | "surligneur" | "gomme";
type Pages = Record<string, BlocEncre>;
const alea = () => Math.random().toString(36).slice(2, 8);

/** Lit les annotations gardées dans le bloc (chaque page = un BlocEncre encodé, validé à la lecture). */
export function lireAnnotations(d: DocumentJoint): Pages {
  const p: Pages = {};
  for (const [k, v] of Object.entries(d.annotations ?? {})) { const b = decoder(v); if (b && /^\d{1,4}$/.test(k)) p[k] = b; }
  return p;
}
export function ecrireAnnotations(p: Pages): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, b] of Object.entries(p)) if (b.traits.length) o[k] = encoder(b);
  return o;
}

function Trace({ t }: { t: Trait }) {
  const d = useMemo(() => contour(t), [t]);
  return <path d={d} style={{ fill: varCouleur(t.couleur) }} className={t.outil === "surligneur" ? "surligne" : undefined} />;
}

function Page({ doc, n, bloc, outil, couleur, ecrire }: {
  doc: pdfjs.PDFDocumentProxy; n: number; bloc: BlocEncre | undefined; outil: Outil; couleur: string;
  ecrire: (n: number, f: (b: BlocEncre) => BlocEncre, hauteur: number) => void;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  const [visible, setVisible] = useState(n <= 2);
  const [encours, setEncours] = useState<Trait | null>(null);
  const geste = useRef<{ id: number; points: PointEncre[] } | null>(null);
  const hauteur = Math.round(LARGEUR * ratio);
  // La page reste claire même en thème sombre (data-theme="light") : c'est du papier, l'encre y reste lisible.

  useEffect(() => {
    let fini = false;
    void doc.getPage(n).then((p) => { if (!fini) { const v = p.getViewport({ scale: 1 }); setRatio(v.height / v.width); } });
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) setVisible(true); }, { rootMargin: "600px" });
    if (cadre.current) io.observe(cadre.current);
    return () => { fini = true; io.disconnect(); };
  }, [doc, n]);

  useEffect(() => {
    if (!visible || !toile.current || !cadre.current) return;
    let tache: ReturnType<pdfjs.PDFPageProxy["render"]> | null = null;
    void doc.getPage(n).then((p) => {
      const c = toile.current, f = cadre.current;
      if (!c || !f) return;
      const v1 = p.getViewport({ scale: 1 });
      const v = p.getViewport({ scale: (f.clientWidth * Math.min(2, window.devicePixelRatio || 1)) / v1.width });
      c.width = Math.round(v.width); c.height = Math.round(v.height);
      tache = p.render({ canvas: c, viewport: v });
      tache.promise.catch(() => {});
    });
    return () => tache?.cancel();
  }, [visible, doc, n]);

  const point = (e: React.PointerEvent): PointEncre => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * LARGEUR, y: ((e.clientY - r.top) / r.height) * hauteur, p: e.pointerType === "pen" ? e.pressure || 0.5 : 0.5 };
  };
  const gommer = (q: PointEncre) => ecrire(n, (b) => {
    const restants = b.traits.filter((t) => !toucheTrait(t, q.x, q.y, 10));
    return restants.length === b.traits.length ? b : { ...b, traits: restants, effaces: [...b.effaces, ...b.traits.filter((t) => !restants.includes(t)).map((t) => t.id)] };
  }, hauteur);
  const trait = (points: PointEncre[]): Trait => ({
    id: idTrait(Date.now(), alea()), outil: outil === "surligneur" ? "surligneur" : "stylo", couleur, e: outil === "surligneur" ? 16 : 2.6, points,
  });

  return (
    <div ref={cadre} className="page-pdf" data-theme="light" style={{ aspectRatio: `1 / ${ratio}` }} data-page={n}>
      <canvas ref={toile} aria-hidden="true" />
      <svg viewBox={`0 0 ${LARGEUR} ${hauteur}`} className={`couche-annotation outil-${outil}`} role="img" aria-label={`Page ${n}${bloc?.traits.length ? `, ${bloc.traits.length} annotation${bloc.traits.length > 1 ? "s" : ""}` : ""}`}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") return; // le doigt fait défiler
          e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
          const q = point(e);
          if (outil === "gomme") { geste.current = { id: e.pointerId, points: [] }; gommer(q); return; }
          geste.current = { id: e.pointerId, points: [q] };
          setEncours(trait([q]));
        }}
        onPointerMove={(e) => {
          const g = geste.current;
          if (!g || g.id !== e.pointerId) return;
          const evs = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
          const r = e.currentTarget.getBoundingClientRect();
          const pts = (evs.length ? evs : [e.nativeEvent]).map((x) => ({ x: ((x.clientX - r.left) / r.width) * LARGEUR, y: ((x.clientY - r.top) / r.height) * hauteur, p: x.pointerType === "pen" ? x.pressure || 0.5 : 0.5 }));
          if (outil === "gomme") { pts.forEach(gommer); return; }
          g.points.push(...pts);
          setEncours(trait(g.points.slice()));
        }}
        onPointerUp={(e) => {
          const g = geste.current;
          geste.current = null;
          if (!g || g.id !== e.pointerId || outil === "gomme") return;
          setEncours(null);
          if (g.points.length < 2) return;
          const t = trait(simplifier(g.points));
          ecrire(n, (b) => ({ ...b, traits: [...b.traits, t] }), hauteur);
        }}
        onPointerCancel={() => { geste.current = null; setEncours(null); }}>
        <g className="couche-surligneur">{bloc?.traits.filter((t) => t.outil === "surligneur").map((t) => <Trace key={t.id} t={t} />)}</g>
        <g>{bloc?.traits.filter((t) => t.outil !== "surligneur").map((t) => <Trace key={t.id} t={t} />)}</g>
        {encours && <Trace t={encours} />}
      </svg>
      <span className="numero-page" aria-hidden="true">{n}</span>
    </div>
  );
}

export default function AnnoterPdf({ document: d, enregistrer, fermer }: {
  document: DocumentJoint; enregistrer: (annotations: Record<string, string>) => void; fermer: () => void;
}) {
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [erreur, setErreur] = useState("");
  const [pages, setPages] = useState<Pages>(() => lireAnnotations(d));
  const [outil, setOutil] = useState<Outil>("stylo");
  const [couleur, setCouleur] = useState("subject-blue");
  const historique = useRef<Pages[]>([]);
  const enregistrerRef = useRef(enregistrer);
  enregistrerRef.current = enregistrer;

  useEffect(() => {
    preparerPdf();
    let tache: pdfjs.PDFDocumentLoadingTask | null = null;
    void invoke<ArrayBuffer>("lire_document", { id: d.id, extension: d.ext }).then((o) => {
      tache = pdfjs.getDocument({ data: new Uint8Array(o), useSystemFonts: true, enableXfa: false, useWasm: false, isOffscreenCanvasSupported: false });
      return tache.promise;
    }).then(setDoc).catch((e: unknown) => setErreur(e instanceof Error ? e.message : String(e)));
    return () => { void tache?.destroy(); };
  }, [d.id, d.ext]);

  // Chaque trait posé est gardé dans la note aussitôt (rien à perdre si l'app se ferme).
  useEffect(() => { enregistrerRef.current(ecrireAnnotations(pages)); }, [pages]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); annuler(); }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  const ecrire = (n: number, f: (b: BlocEncre) => BlocEncre, hauteur: number) => setPages((p) => {
    const avant = p[String(n)] ?? { version: 1, id: `p${n}${alea()}`, hauteur, papier: "blanc", traits: [], effaces: [] };
    const apres = f(avant);
    if (apres === avant) return p;
    historique.current = [...historique.current.slice(-49), p];
    return { ...p, [String(n)]: apres };
  });
  const annuler = () => { const prec = historique.current.pop(); if (prec) setPages(prec); };
  const total = Object.values(pages).reduce((s, b) => s + b.traits.length, 0);

  return (
    <div className="voile annoter-pdf" role="dialog" aria-modal="true" aria-label={`Annoter ${d.nom}`}>
      <div className="barre-annoter" role="toolbar" aria-label="Outils d'annotation">
        <b className="titre-annoter" title={d.nom}>{d.nom}</b>
        <span className="t3">{doc ? `${doc.numPages} page${doc.numPages > 1 ? "s" : ""}` : "Ouverture…"}{total ? ` · ${total} annotation${total > 1 ? "s" : ""}` : ""}</span>
        <div className="groupe-encre" role="group" aria-label="Outil">
          <button aria-pressed={outil === "stylo"} aria-label="Stylo" title="Stylo" onClick={() => setOutil("stylo")}><PenLine className="ico" /></button>
          <button aria-pressed={outil === "surligneur"} aria-label="Surligneur" title="Surligneur" onClick={() => setOutil("surligneur")}><Highlighter className="ico" /></button>
          <button aria-pressed={outil === "gomme"} aria-label="Gomme" title="Gomme" onClick={() => setOutil("gomme")}><Eraser className="ico" /></button>
        </div>
        <div className="groupe-encre couleurs" role="group" aria-label="Couleur">
          {COULEURS.map((c) => (
            <button key={c.cle} aria-pressed={couleur === c.cle} aria-label={c.nom} title={c.nom} onClick={() => { setCouleur(c.cle); if (outil === "gomme") setOutil("stylo"); }}>
              <span className="pastille-encre" style={{ background: varCouleur(c.cle) }} />
            </button>
          ))}
        </div>
        <button aria-label="Annuler" title="Annuler (Ctrl Z)" onClick={annuler} disabled={!historique.current.length}><Undo2 className="ico" /></button>
        <span className="t3 aide-annoter">Stylet ou souris pour écrire · doigt pour défiler</span>
        <button className="btn principal petit fermer-annoter" onClick={fermer}><X className="ico" />Terminer</button>
      </div>
      <div className="pages-pdf">
        {erreur && <p className="vide">Ce PDF ne s'ouvre pas ici : {erreur}</p>}
        {doc && Array.from({ length: doc.numPages }, (_, i) => (
          <Page key={i + 1} doc={doc} n={i + 1} bloc={pages[String(i + 1)]} outil={outil} couleur={couleur} ecrire={ecrire} />
        ))}
      </div>
    </div>
  );
}
