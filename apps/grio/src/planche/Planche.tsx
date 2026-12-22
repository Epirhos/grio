/**
 * Planche (A5, J42, ADR 0039) : surface libre d'une note pour relier les idées.
 * Large : six objets, flèches, stylet. Téléphone : lecture, zoom et annotation au stylet seulement.
 * Garde-fous : une taille de texte, quatre teintes, aucune mise en forme fine ; rien n'est chargé du web.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as EvPointeur } from "react";
import {
  ArrowUpRight, Download, Eraser, FileText, Image as IconeImage, Link2, List, Minus, MousePointer2, Pen, Plus, Quote,
  StickyNote, Type, Undo2, X, Lasso, ListChecks,
} from "lucide-react";
import {
  ajouterObjet, boiteObjet, bornesPlanche, cheminTrace, deplacerObjet, idTrait, majObjet, OBJETS_MAX, plancheEnMarkdown,
  plancheVide, relier, retirerObjets, segmentFleche, titreDeNote, toucheTrait, versNote,
  type Id, type ObjetPlanche, type Planche as DonneesPlanche, type PointEncre,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import type { Aller } from "../navigation";
import { ChoixNote } from "../composants/ChoixNote";
import { annoncer } from "../composants/Annonce";
import { enregistrerExport } from "../etat/fichiers";
import { enregistrerPiece, ErreurImage, preparerImage, urlPiece } from "../pieces/pieces";
import { plancheEnPng } from "./png";
import { useRedressement } from "../encre/redressement";
import { COULEURS, varCouleur } from "../encre/couleurs";

type Outil = "selection" | "lasso" | "texte" | "postit" | "stylo" | "gomme" | "fleche";
type Camera = { x: number; y: number; z: number };
type Geste =
  | { type: "pan"; sx: number; sy: number; cam: Camera }
  | { type: "pinch"; d0: number; m0: { x: number; y: number }; cam: Camera }
  | { type: "trait"; points: PointEncre[]; forme?: boolean }
  | { type: "deplacer"; id: Id; x: number; y: number; ids?: Id[] }
  | { type: "lasso"; points: { x: number; y: number }[] }
  | { type: "poser"; x: number; y: number; genre: "texte" | "postit"; pointeur: string }
  | { type: "fleche"; de: Id; x: number; y: number }
  | { type: "gomme" };

const ZOOM_MIN = 0.25, ZOOM_MAX = 4, EPAISSEUR = 2.4;
const maintenant = () => new Date().toISOString();
const borne = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
const estCompact = () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width:699px)").matches;

const NOM_TEINTE = ["ambre", "vert", "bleu", "rose"];

function libelleObjet(o: ObjetPlanche, titre: (id: Id) => string): string {
  switch (o.type) {
    case "texte": return `Texte : ${o.texte || "vide"}`;
    case "postit": return `Post-it ${NOM_TEINTE[o.teinte] ?? ""} : ${o.texte || "vide"}`;
    case "image": return `Image${o.legende ? ` : ${o.legende}` : ""}`;
    case "source": return `Source : « ${o.citation} »${o.auteur ? `, ${o.auteur}` : ""}`;
    case "renvoi": return `Renvoi vers ${titre(o.cible.id)}`;
    case "trace": return "Tracé";
  }
}

const ImagePlanche = memo(function ImagePlanche({ pieceId, alt }: { pieceId: string; alt: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => { let vivant = true; urlPiece(pieceId).then((u) => vivant && setSrc(u)).catch(() => {}); return () => { vivant = false; }; }, [pieceId]);
  return src ? <img src={src} alt={alt} draggable={false} /> : <span className="t3">Image introuvable</span>;
});

/**
 * Champ d'un texte ou d'un post-it en cours d'écriture. Enregistré au départ du champ, et aussi s'il
 * disparaît sans perdre le focus (autre objet créé, raccourci, stylet) : jamais de texte perdu.
 */
/** Point dans un polygone (lasso) : règle pair-impair. */
const dansPolygone = (x: number, y: number, poly: { x: number; y: number }[]) => {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-9) + a.x) dedans = !dedans;
  }
  return dedans;
};
/** Centre d'un objet, tracés compris (boîte des points). */
const centreObjet = (o: ObjetPlanche) => {
  if (o.type === "trace") {
    const xs = o.trait.points.map((q) => q.x), ys = o.trait.points.map((q) => q.y);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  }
  const b = boiteObjet(o);
  return { x: b.x + b.l / 2, y: b.y + b.h / 2 };
};
const COCHE = /^\[( |x|X)\] ?/;
/** Texte avec lignes « [ ] » / « [x] » : des cases qu'on coche d'une touche (J48). */
function TexteACocher({ texte, cocher }: { texte: string; cocher?: ((ligne: number) => void) | undefined }) {
  if (!texte) return <p><span className="t3">Écrire…</span></p>;
  if (!texte.split("\n").some((l) => COCHE.test(l))) return <p>{texte}</p>;
  return (
    <div className="texte-cases">
      {texte.split("\n").map((l, i) => {
        const m = l.match(COCHE);
        if (!m) return <p key={i}>{l || "\u00a0"}</p>;
        const fait = m[1] !== " ";
        return (
          <label key={i} className={`case-planche${fait ? " faite" : ""}`} onPointerDown={(e) => e.stopPropagation()}>
            <input type="checkbox" checked={fait} disabled={!cocher} onChange={() => cocher?.(i)} />
            <span>{l.slice(m[0].length)}</span>
          </label>
        );
      })}
    </div>
  );
}

function ChampObjet({ o, finEdition }: { o: ObjetPlanche & { type: "texte" | "postit" }; finEdition: (id: Id, texte: string) => void }) {
  const champ = useRef<HTMLTextAreaElement>(null);
  const fini = useRef(false);
  const ouvert = useRef(Date.now());
  const fin = useRef(finEdition);
  fin.current = finEdition;
  useEffect(() => {
    // Le focus est repris à l'image suivante : l'appui qui a créé l'objet ne doit pas le lui voler.
    const id = requestAnimationFrame(() => { const t = champ.current; if (t && document.activeElement !== t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } });
    const el = champ.current;
    return () => { cancelAnimationFrame(id); if (!fini.current && el) { fini.current = true; fin.current(o.id, el.value); } };
  }, [o.id]);
  return (
    <textarea ref={champ} autoFocus defaultValue={o.texte} maxLength={o.type === "postit" ? 1000 : 5000} aria-label={o.type === "postit" ? "Texte du post-it" : "Texte"}
      onBlur={(e) => {
        const t = e.currentTarget;
        const surface = (e.relatedTarget as Element | null)?.classList.contains("surface-planche") || !e.relatedTarget;
        if (surface && Date.now() - ouvert.current < 300) { requestAnimationFrame(() => t.focus()); return; }
        if (fini.current) return;
        fini.current = true;
        finEdition(o.id, t.value);
      }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.currentTarget.blur(); } }} />
  );
}

const VueObjet = memo(function VueObjet({ o, choisi, edition, titre, lecture, editer, finEdition, cocher }: {
  o: ObjetPlanche; choisi: boolean; edition: boolean; titre: (id: Id) => string; lecture: boolean;
  editer: (id: Id) => void; finEdition: (id: Id, texte: string) => void; cocher: (id: Id, ligne: number) => void;
}) {
  if (o.type === "trace") return null;
  const b = boiteObjet(o);
  const style = { left: o.x, top: o.y, width: b.l, minHeight: o.type === "texte" ? undefined : b.h } as CSSProperties;
  const classe = `objet-planche ${o.type}${o.type === "postit" ? ` teinte-${o.teinte}` : ""}${choisi ? " choisi" : ""}`;
  const commun = { "data-objet": o.id, className: classe, style, tabIndex: 0, "aria-label": libelleObjet(o, titre), role: "group" as const };
  if ((o.type === "texte" || o.type === "postit") && edition && !lecture) {
    return (
      <div {...commun}>
        <ChampObjet o={o} finEdition={finEdition} />
      </div>
    );
  }
  switch (o.type) {
    case "texte": case "postit":
      return <div {...commun} onDoubleClick={() => !lecture && editer(o.id)}><TexteACocher texte={o.texte} cocher={lecture ? undefined : (l) => cocher(o.id, l)} /></div>;
    case "image":
      return <figure {...commun}><ImagePlanche pieceId={o.pieceId} alt={o.legende ?? ""} />{o.legende && <figcaption className="t3">{o.legende}</figcaption>}</figure>;
    case "source":
      // Adresse affichée en texte, jamais chargée ni ouverte par la planche.
      return <blockquote {...commun}><Quote className="ico" aria-hidden="true" /><p>{o.citation}</p><footer className="t3">{o.auteur ? `${o.auteur} · ` : ""}<span className="url">{o.url}</span></footer></blockquote>;
    case "renvoi":
      return <div {...commun}><FileText className="ico" aria-hidden="true" /><span>{titre(o.cible.id)}</span></div>;
  }
});

export function Planche({ noteId, fermer, aller }: { noteId: Id; fermer: () => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const note = etat.notes.find((n) => n.id === noteId);
  const stockee = etat.planches?.find((p) => p.id === noteId);
  const [p, setP] = useState<DonneesPlanche>(() => stockee ?? plancheVide(noteId, maintenant()));
  const [cam, setCam] = useState<Camera>({ x: 80, y: 80, z: 1 });
  const [outil, setOutil] = useState<Outil>("selection");
  const [teinte, setTeinte] = useState(0);
  const [choisi, setChoisi] = useState<Id | null>(null);
  /** Plusieurs éléments pris au lasso (J48) : se déplacent et se suppriment ensemble. */
  const [groupe, setGroupe] = useState<Id[]>([]);
  const [lasso, setLasso] = useState<{ x: number; y: number }[] | null>(null);
  const [edition, setEdition] = useState<Id | null>(null);
  const [enCours, setEnCours] = useState<PointEncre[] | null>(null);
  const [flecheEnCours, setFlecheEnCours] = useState<{ de: Id; x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<null | "ajout" | "export">(null);
  const [dialogue, setDialogue] = useState<null | "source" | "renvoi" | "note">(null);
  const [liste, setListe] = useState(false);
  const [lecture] = useState(estCompact);
  const surface = useRef<HTMLDivElement>(null);
  const geste = useRef<Geste | null>(null);
  const redresse = useRedressement();
  const [encre, setEncre] = useState(() => localStorage.getItem("grio.planche.encre") ?? "ink");
  useEffect(() => { localStorage.setItem("grio.planche.encre", encre); }, [encre]);
  const essayerForme = () => {
    const g = geste.current;
    if (g?.type !== "trait" || g.forme) return null;
    return { points: g.points, poser: (r: { points: PointEncre[] }) => { g.points = r.points; g.forme = true; setEnCours([...r.points]); } };
  };
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const historique = useRef<DonneesPlanche[]>([]);
  const espace = useRef(false);
  const fichier = useRef<HTMLInputElement>(null);
  const pRef = useRef(p); pRef.current = p;

  const titres = useMemo(() => new Map(etat.notes.map((n) => [n.id, titreDeNote(n)])), [etat.notes]);
  const titre = useCallback((id: Id) => titres.get(id) ?? "Note supprimée", [titres]);

  // Enregistrement différé ; une planche jamais remplie n'est pas créée.
  useEffect(() => {
    if (!stockee && !p.objets.length) return;
    if (stockee === p) return;
    const t = setTimeout(() => envoyer({ type: "planche_maj", planche: p }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);
  useEffect(() => () => { const d = pRef.current; if (d.objets.length || etat.planches?.some((x) => x.id === noteId)) envoyer({ type: "planche_maj", planche: d }); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);

  const faire = useCallback((suivante: DonneesPlanche) => {
    historique.current = [...historique.current.slice(-49), pRef.current];
    setP(suivante);
  }, []);
  const annuler = useCallback(() => { const prec = historique.current.pop(); if (prec) setP(prec); }, []);

  const versMonde = useCallback((cx: number, cy: number) => {
    const r = surface.current!.getBoundingClientRect();
    return { x: (cx - r.left - cam.x) / cam.z, y: (cy - r.top - cam.y) / cam.z };
  }, [cam]);

  const cadrer = useCallback(() => {
    const b = bornesPlanche(pRef.current), r = surface.current?.getBoundingClientRect();
    if (!r) return;
    if (!b) { setCam({ x: r.width / 2 - 200, y: r.height / 3, z: 1 }); return; }
    const z = borne(Math.min(1.2, (r.width - 80) / b.l, (r.height - 80) / b.h));
    setCam({ x: (r.width - b.l * z) / 2 - b.x * z, y: (r.height - b.h * z) / 2 - b.y * z, z });
  }, []);
  useEffect(() => { cadrer(); }, [cadrer]);

  const zoomer = useCallback((facteur: number, cx?: number, cy?: number) => {
    const r = surface.current!.getBoundingClientRect();
    const mx = cx ?? r.width / 2, my = cy ?? r.height / 2;
    setCam((c) => { const z = borne(c.z * facteur); return { z, x: mx - (mx - c.x) * (z / c.z), y: my - (my - c.y) * (z / c.z) }; });
  }, []);

  // Molette : défilement ; Ctrl + molette ou pincement du pavé : zoom (écouteur non passif).
  useEffect(() => {
    const el = surface.current!;
    const f = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomer(Math.exp(-e.deltaY / 300), e.clientX - r.left, e.clientY - r.top);
      else setCam((c) => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }));
    };
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, [zoomer]);

  const centreVue = useCallback(() => {
    const r = surface.current!.getBoundingClientRect();
    return versMonde(r.left + r.width / 2, r.top + r.height / 2);
  }, [versMonde]);

  const poser = useCallback((o: ObjetPlanche) => {
    if (pRef.current.objets.length >= OBJETS_MAX) { annoncer(`Une planche garde ${OBJETS_MAX} éléments au plus.`); return; }
    faire(ajouterObjet(pRef.current, o, maintenant()));
    setChoisi(o.id);
  }, [faire]);

  const importerImage = useCallback(async (f: Blob, ou?: { x: number; y: number }) => {
    try {
      const octets = await preparerImage(f); // ré-encodée : aucune métadonnée de l'original (EXIF, GPS)
      const pieceId = await enregistrerPiece(octets);
      const img = await createImageBitmap(new Blob([octets as BlobPart], { type: "image/jpeg" }));
      const k = Math.min(1, 320 / Math.max(img.width, img.height));
      const c = ou ?? centreVue();
      poser({ id: nouvelId(), type: "image", pieceId, x: c.x - (img.width * k) / 2, y: c.y - (img.height * k) / 2, l: Math.round(img.width * k), h: Math.round(img.height * k) });
      img.close();
    } catch (e) { annoncer(e instanceof ErreurImage ? e.message : "Cette image n'a pas pu être ajoutée."); }
  }, [centreVue, poser]);

  // Coller une image depuis le presse-papiers.
  useEffect(() => {
    if (lecture) return;
    const f = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("textarea,input")) return;
      const img = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
      if (img) { e.preventDefault(); void importerImage(img); }
    };
    window.addEventListener("paste", f);
    return () => window.removeEventListener("paste", f);
  }, [importerImage, lecture]);

  const supprimerChoisi = useCallback(() => {
    if (!choisi) return;
    faire(retirerObjets(pRef.current, [choisi], maintenant()));
    setChoisi(null);
    surface.current?.focus();
  }, [choisi, faire]);

  // Clavier : Échap, Ctrl Z, espace (main), flèches et Suppr sur l'objet focalisé.
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      const saisie = (e.target as HTMLElement | null)?.closest?.("textarea,input,select,.voile");
      if (e.key === "Escape" && !saisie) {
        if (menu) setMenu(null); else if (liste) setListe(false); else if (groupe.length) setGroupe([]); else if (choisi) setChoisi(null); else fermer();
        e.preventDefault(); e.stopPropagation(); return;
      }
      if (saisie) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); annuler(); return; }
      if (e.key === " ") { espace.current = true; return; }
      if (lecture) return;
      if (groupe.length && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); faire(retirerObjets(pRef.current, groupe, maintenant())); setGroupe([]); return; }
      const id = (document.activeElement as HTMLElement | null)?.dataset?.objet;
      if (!id) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); faire(retirerObjets(pRef.current, [id], maintenant())); setChoisi(null); surface.current?.focus(); return; }
      if (e.key === "Enter") { const o = pRef.current.objets.find((x) => x.id === id); if (o?.type === "texte" || o?.type === "postit") { e.preventDefault(); setEdition(id); } else if (o?.type === "renvoi") { e.preventDefault(); fermer(); aller({ nom: "note", id: o.cible.id }); } return; }
      const pas = e.shiftKey ? 50 : 10;
      const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
      if (d) { e.preventDefault(); faire(majObjet(pRef.current, id, (o) => deplacerObjet(o, d[0]!, d[1]!), maintenant())); }
    };
    const haut = (e: KeyboardEvent) => { if (e.key === " ") espace.current = false; };
    window.addEventListener("keydown", bas, true);
    window.addEventListener("keyup", haut);
    return () => { window.removeEventListener("keydown", bas, true); window.removeEventListener("keyup", haut); };
  }, [aller, annuler, choisi, faire, fermer, groupe, lecture, liste, menu]);

  const gommerEn = useCallback((m: { x: number; y: number }) => {
    const rayon = 8 / cam.z;
    const touches = pRef.current.objets.filter((o) => o.type === "trace" && toucheTrait(o.trait, m.x, m.y, rayon)).map((o) => o.id);
    if (touches.length) setP(retirerObjets(pRef.current, touches, maintenant()));
  }, [cam.z]);

  const surAppui = (e: EvPointeur<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("textarea")) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    const r = e.currentTarget.getBoundingClientRect();
    if (pointeurs.current.size === 2) {
      const [a, b] = [...pointeurs.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      setEnCours(null);
      geste.current = { type: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), m0: { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top }, cam };
      return;
    }
    const cible = (e.target as HTMLElement).closest<HTMLElement>("[data-objet]")?.dataset.objet;
    const m = versMonde(e.clientX, e.clientY);
    const pan = () => { geste.current = { type: "pan", sx: e.clientX, sy: e.clientY, cam }; };
    if (e.button === 1 || espace.current) return pan();
    if (e.pointerType === "touch" && (lecture || !cible || outil !== "selection")) return pan();
    if (edition) setEdition(null);
    const crayon = e.pointerType === "pen";
    if (outil === "gomme") { historique.current.push(pRef.current); geste.current = { type: "gomme" }; gommerEn(m); return; }
    if (outil === "stylo" || (crayon && !cible && outil === "selection") || (lecture && crayon)) {
      const pr = crayon && e.pressure > 0 ? e.pressure : 0.5;
      geste.current = { type: "trait", points: [{ x: m.x, y: m.y, p: pr }] };
      setEnCours([{ x: m.x, y: m.y, p: pr }]);
      redresse.suivre(e.clientX, e.clientY, essayerForme);
      return;
    }
    if (lecture) return pan();
    if (outil === "texte" || outil === "postit") {
      if (cible) { setChoisi(cible); return; }
      // Création au LÂCHER (J48) : tout l'appui (souris, doigt, stylet) est fini quand le champ s'ouvre,
      // plus rien ne peut lui voler le focus. Pas de mousedown non plus.
      e.preventDefault();
      geste.current = { type: "poser", x: m.x, y: m.y, genre: outil, pointeur: e.pointerType };
      return;
    }
    if (outil === "lasso") {
      setChoisi(null); setGroupe([]);
      geste.current = { type: "lasso", points: [m] };
      setLasso([m]);
      return;
    }
    if (outil === "fleche") {
      if (cible) { geste.current = { type: "fleche", de: cible, x: m.x, y: m.y }; setFlecheEnCours({ de: cible, ...m }); }
      return;
    }
    if (cible && groupe.includes(cible)) {
      historique.current = [...historique.current.slice(-49), pRef.current];
      geste.current = { type: "deplacer", id: cible, x: m.x, y: m.y, ids: groupe };
      return;
    }
    if (cible) {
      // Deuxième touche sur un texte ou un post-it déjà choisi : on écrit (le double-clic est dur au stylet).
      const o = pRef.current.objets.find((x) => x.id === cible);
      if (choisi === cible && (o?.type === "texte" || o?.type === "postit")) { e.preventDefault(); setEdition(cible); return; }
      setChoisi(cible); setGroupe([]);
      historique.current = [...historique.current.slice(-49), pRef.current];
      geste.current = { type: "deplacer", id: cible, x: m.x, y: m.y };
      return;
    }
    setChoisi(null); setGroupe([]);
    pan();
  };

  const surDeplacement = (e: EvPointeur<HTMLDivElement>) => {
    if (!pointeurs.current.has(e.pointerId)) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = geste.current;
    if (!g) return;
    if (g.type === "pan") { setCam({ ...g.cam, x: g.cam.x + e.clientX - g.sx, y: g.cam.y + e.clientY - g.sy }); return; }
    if (g.type === "pinch") {
      const [a, b] = [...pointeurs.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      if (!a || !b) return;
      const r = e.currentTarget.getBoundingClientRect();
      const z = borne(g.cam.z * Math.hypot(a.x - b.x, a.y - b.y) / g.d0);
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      setCam({ z, x: mx - (g.m0.x - g.cam.x) * (z / g.cam.z), y: my - (g.m0.y - g.cam.y) * (z / g.cam.z) });
      return;
    }
    const evs = (e.nativeEvent.getCoalescedEvents?.() ?? []).length ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
    if (g.type === "trait") {
      if (g.forme) return; // forme posée : elle ne bouge plus jusqu'au lâcher
      redresse.suivre(e.clientX, e.clientY, essayerForme);
      for (const ev of evs) { const m = versMonde(ev.clientX, ev.clientY); g.points.push({ x: m.x, y: m.y, p: e.pointerType === "pen" && ev.pressure > 0 ? ev.pressure : 0.5 }); }
      setEnCours([...g.points]);
      return;
    }
    const m = versMonde(e.clientX, e.clientY);
    if (g.type === "gomme") { for (const ev of evs) gommerEn(versMonde(ev.clientX, ev.clientY)); return; }
    if (g.type === "fleche") { setFlecheEnCours({ de: g.de, ...m }); return; }
    if (g.type === "lasso") { g.points.push(m); setLasso([...g.points]); return; }
    if (g.type === "poser") return;
    if (g.type === "deplacer") {
      const dx = m.x - g.x, dy = m.y - g.y;
      g.x = m.x; g.y = m.y;
      if (g.ids) setP((q) => g.ids!.reduce((acc, id) => majObjet(acc, id, (o) => deplacerObjet(o, dx, dy), maintenant()), q));
      else setP((q) => majObjet(q, g.id, (o) => deplacerObjet(o, dx, dy), maintenant()));
    }
  };

  const surFin = (e: EvPointeur<HTMLDivElement>) => {
    pointeurs.current.delete(e.pointerId);
    const g = geste.current;
    geste.current = null;
    if (!g) return;
    if (g.type === "trait") {
      redresse.finir();
      setEnCours(null);
      if (e.type === "pointercancel") return;
      const id = idTrait(Date.now(), nouvelId());
      poser({ id, type: "trace", x: 0, y: 0, trait: { id, outil: "stylo", couleur: encre, e: EPAISSEUR, points: g.points } });
      setChoisi(null);
    } else if (g.type === "poser") {
      if (e.type === "pointercancel") return;
      const id = nouvelId();
      poser(g.genre === "texte" ? { id, type: "texte", x: g.x, y: g.y - 12, l: 240, texte: "" } : { id, type: "postit", x: g.x - 90, y: g.y - 30, texte: "", teinte });
      setChoisi(id); setEdition(id); setOutil("selection");
    } else if (g.type === "lasso") {
      setLasso(null);
      if (g.points.length < 3) return;
      const ids = pRef.current.objets.filter((o) => { const c = centreObjet(o); return dansPolygone(c.x, c.y, g.points); }).map((o) => o.id);
      setGroupe(ids);
      setOutil("selection");
      if (!ids.length) annoncer("Rien dans le lasso.");
    } else if (g.type === "fleche") {
      setFlecheEnCours(null);
      const vers = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-objet]")?.dataset.objet;
      if (vers && vers !== g.de) faire(relier(pRef.current, g.de, vers, nouvelId(), maintenant()));
    } else if (g.type === "deplacer") {
      // Un simple clic sans déplacement ne doit pas remplir l'historique.
      const avant = historique.current[historique.current.length - 1];
      if (avant && avant.objets.find((o) => o.id === g.id) === pRef.current.objets.find((o) => o.id === g.id)) historique.current.pop();
    }
    if (pointeurs.current.size === 1 && e.pointerType === "touch") {
      const [rest] = [...pointeurs.current.values()];
      if (rest) geste.current = { type: "pan", sx: rest.x, sy: rest.y, cam };
    }
  };

  const finEdition = useCallback((id: Id, texte: string) => {
    setEdition((e) => (e === id ? null : e));
    const t = texte.trim();
    const o = pRef.current.objets.find((x) => x.id === id);
    if (!o) return;
    if (!t && o.type === "texte") { setP(retirerObjets(pRef.current, [id], maintenant())); return; }
    if ((o.type === "texte" || o.type === "postit") && o.texte !== t) faire(majObjet(pRef.current, id, (x) => ({ ...x, texte: t }) as ObjetPlanche, maintenant()));
  }, [faire]);

  const cocher = useCallback((id: Id, ligne: number) => {
    faire(majObjet(pRef.current, id, (o) => {
      if (o.type !== "texte" && o.type !== "postit") return o;
      const ls = o.texte.split("\n");
      const l = ls[ligne] ?? "";
      ls[ligne] = l.replace(COCHE, (m) => (m.startsWith("[ ]") ? "[x] " : "[ ] "));
      return { ...o, texte: ls.join("\n") } as ObjetPlanche;
    }, maintenant()));
  }, [faire]);
  /** Transforme le texte choisi en liste à cocher (ou l'inverse). */
  const basculerListe = (id: Id) => {
    faire(majObjet(pRef.current, id, (o) => {
      if (o.type !== "texte" && o.type !== "postit") return o;
      const ls = (o.texte || "").split("\n");
      const deja = ls.every((l) => !l.trim() || COCHE.test(l));
      return { ...o, texte: ls.map((l) => (!l.trim() ? l : deja ? l.replace(COCHE, "") : `[ ] ${l}`)).join("\n") || "[ ] " } as ObjetPlanche;
    }, maintenant()));
  };

  const exporter = async (format: "png" | "md") => {
    setMenu(null);
    const nom = (note ? titreDeNote(note) : "planche").replace(/[\\/:*?"<>|]/g, "-").slice(0, 80) || "planche";
    if (format === "md") { await enregistrerExport(`${nom} - planche.md`, plancheEnMarkdown(p, note ? titreDeNote(note) : "Planche", (c) => titre(c.id)), { name: "Markdown", extensions: ["md"] }); return; }
    const png = await plancheEnPng(p, titre);
    if (png) await enregistrerExport(`${nom} - planche.png`, png, { name: "Image PNG", extensions: ["png"] });
    else annoncer("La planche est vide.");
  };

  const objetChoisi = choisi ? p.objets.find((o) => o.id === choisi) : undefined;
  const traces = p.objets.filter((o): o is Extract<ObjetPlanche, { type: "trace" }> => o.type === "trace");
  const segments = p.fleches.map((f) => ({ f, s: segmentFleche(p, f) })).filter((x) => x.s);
  const origine = flecheEnCours ? p.objets.find((o) => o.id === flecheEnCours.de) : undefined;
  const boiteOrigine = origine ? boiteObjet(origine) : null;
  const outils: { id: Outil; nom: string; ico: typeof Pen; touche?: string }[] = lecture
    ? [{ id: "selection", nom: "Se déplacer", ico: MousePointer2 }, { id: "stylo", nom: "Stylo", ico: Pen }, { id: "gomme", nom: "Gomme", ico: Eraser }]
    : [
        { id: "selection", nom: "Sélection", ico: MousePointer2 }, { id: "lasso", nom: "Lasso : entoure plusieurs éléments", ico: Lasso }, { id: "texte", nom: "Texte", ico: Type }, { id: "postit", nom: "Post-it", ico: StickyNote },
        { id: "stylo", nom: "Stylo", ico: Pen }, { id: "gomme", nom: "Gomme", ico: Eraser }, { id: "fleche", nom: "Flèche (d'un élément à un autre)", ico: ArrowUpRight },
      ];

  return (
    <div className={`planche${lecture ? " lecture" : ""}`} role="dialog" aria-modal="true" aria-label={`Planche de ${note ? titreDeNote(note) : "la note"}`}>
      <header className="barre-planche">
        <button className="btn icone discret" onClick={fermer} aria-label="Fermer la planche" title="Fermer (Échap)"><X className="ico" /></button>
        <span className="titre-planche"><span className="t3">Planche · </span>{note ? titreDeNote(note) : ""}</span>
        <div className="outils-planche" role="toolbar" aria-label="Outils">
          {outils.map((o) => (
            <button key={o.id} className="btn icone discret" aria-pressed={outil === o.id} aria-label={o.nom} title={o.nom} onClick={() => { setOutil(o.id); setMenu(null); }}><o.ico className="ico" /></button>
          ))}
          {outil === "postit" && (
            <span className="teintes" role="radiogroup" aria-label="Teinte du post-it">
              {NOM_TEINTE.map((n, i) => <button key={n} role="radio" aria-checked={teinte === i} aria-label={n} className={`teinte teinte-${i}`} onClick={() => setTeinte(i)} />)}
            </span>
          )}
          {outil === "stylo" && (
            <span className="nuancier-planche" role="radiogroup" aria-label="Couleur du stylo">
              {COULEURS.slice(0, 5).map((c) => <button key={c.cle} role="radio" aria-checked={encre === c.cle} aria-label={c.nom} data-tip={c.nom} style={{ "--pastille": varCouleur(c.cle) } as CSSProperties} onClick={() => setEncre(c.cle)} />)}
            </span>
          )}
          {!lecture && (
            <span className="menu-ancre">
              <button className="btn icone discret" aria-label="Ajouter une image, une source ou une note" title="Ajouter" aria-expanded={menu === "ajout"} onClick={() => setMenu(menu === "ajout" ? null : "ajout")}><Plus className="ico" /></button>
              {menu === "ajout" && (
                <div className="flottant menu" role="menu">
                  <button role="menuitem" onClick={() => { setMenu(null); fichier.current?.click(); }}><IconeImage className="ico" />Image</button>
                  <button role="menuitem" onClick={() => { setMenu(null); setDialogue("source"); }}><Quote className="ico" />Source (citation et lien)</button>
                  <button role="menuitem" onClick={() => { setMenu(null); setDialogue("renvoi"); }}><Link2 className="ico" />Renvoi vers une note</button>
                </div>
              )}
            </span>
          )}
        </div>
        <div className="actions-planche">
          <button className="btn icone discret" onClick={annuler} aria-label="Annuler" title="Annuler (Ctrl Z)" disabled={!historique.current.length}><Undo2 className="ico" /></button>
          <button className="btn icone discret" aria-pressed={liste} onClick={() => setListe(!liste)} aria-label="Liste des éléments et des liens" title="Liste des éléments"><List className="ico" /></button>
          {!lecture && <button className="btn" onClick={() => setDialogue("note")} disabled={!p.objets.some((o) => o.type === "texte" || o.type === "postit")}>Transformer en note</button>}
          <span className="menu-ancre">
            <button className="btn icone discret" aria-label="Exporter" title="Exporter" aria-expanded={menu === "export"} onClick={() => setMenu(menu === "export" ? null : "export")}><Download className="ico" /></button>
            {menu === "export" && (
              <div className="flottant menu droite" role="menu">
                <button role="menuitem" onClick={() => void exporter("png")}>Image PNG</button>
                <button role="menuitem" onClick={() => void exporter("md")}>Markdown (idées et liens)</button>
              </div>
            )}
          </span>
        </div>
      </header>

      <div ref={surface} className={`surface-planche outil-${outil}`} tabIndex={-1}
        onPointerDown={surAppui} onPointerMove={surDeplacement} onPointerUp={surFin} onPointerCancel={surFin}
        onDragOver={(e) => { if (!lecture) e.preventDefault(); }}
        onDrop={(e) => { const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith("image/")); if (f && !lecture) { e.preventDefault(); void importerImage(f, versMonde(e.clientX, e.clientY)); } }}>
        <div className="monde" style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})` }}>
          {p.objets.map((o) => (
            <VueObjet key={o.id} o={o} choisi={choisi === o.id || groupe.includes(o.id)} edition={edition === o.id} titre={titre} lecture={lecture}
              editer={setEdition} finEdition={finEdition} cocher={cocher} />
          ))}
          <svg className="calque-planche" aria-hidden="true">
            <defs><marker id="pointe-planche" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker></defs>
            {segments.map(({ f, s }) => <line key={f.id} x1={s!.x1} y1={s!.y1} x2={s!.x2} y2={s!.y2} markerEnd="url(#pointe-planche)" />)}
            {boiteOrigine && flecheEnCours && <line className="provisoire" x1={boiteOrigine.x + boiteOrigine.l / 2} y1={boiteOrigine.y + boiteOrigine.h / 2} x2={flecheEnCours.x} y2={flecheEnCours.y} markerEnd="url(#pointe-planche)" />}
            {lasso && <polyline className="lasso-planche" points={lasso.map((q) => `${q.x},${q.y}`).join(" ")} />}
            {traces.map((o) => <path key={o.id} className={`trace${choisi === o.id || groupe.includes(o.id) ? " choisie" : ""}`} data-objet={o.id} d={cheminTrace(o)} style={{ fill: varCouleur(o.trait.couleur) }} />)}
            {enCours && <path className="trace" d={cheminTrace({ id: "_", type: "trace", x: 0, y: 0, trait: { id: "_", outil: "stylo", couleur: encre, e: EPAISSEUR, points: enCours } })} style={{ fill: varCouleur(encre) }} />}
          </svg>
        </div>
        {!p.objets.length && (
          <p className="invite-planche t3">
            {lecture ? "Planche vide. Elle se remplit depuis un ordinateur ou une tablette ; ici, tu peux annoter au stylet."
              : "Pose tes idées : Texte, Post-it, ou le stylet pour dessiner. Relie-les avec la Flèche. Une image se colle ou se glisse ici."}
          </p>
        )}
      </div>

      <div className="zoom-planche" role="group" aria-label="Zoom">
        <button className="btn icone discret" onClick={() => zoomer(1 / 1.25)} aria-label="Dézoomer"><Minus className="ico" /></button>
        <button className="pourcent" onClick={cadrer} title="Tout voir">{Math.round(cam.z * 100)} %</button>
        <button className="btn icone discret" onClick={() => zoomer(1.25)} aria-label="Zoomer"><Plus className="ico" /></button>
      </div>
      {objetChoisi && !lecture && !edition && (
        <div className="choix-planche" role="toolbar" aria-label="Élément choisi">
          {objetChoisi.type === "trace" && (
            <span className="nuancier-planche" role="radiogroup" aria-label="Couleur du trait">
              {COULEURS.map((c) => <button key={c.cle} role="radio" aria-checked={objetChoisi.trait.couleur === c.cle} aria-label={c.nom} data-tip={c.nom} style={{ "--pastille": varCouleur(c.cle) } as CSSProperties}
                onClick={() => { setEncre(c.cle); faire(majObjet(pRef.current, objetChoisi.id, (o) => (o.type === "trace" ? { ...o, trait: { ...o.trait, couleur: c.cle } } : o), maintenant())); }} />)}
            </span>
          )}
          {objetChoisi.type === "postit" && (
            <span className="teintes" role="radiogroup" aria-label="Teinte du post-it">
              {NOM_TEINTE.map((n, i) => <button key={n} role="radio" aria-checked={objetChoisi.teinte === i} aria-label={n} data-tip={n} className={`teinte teinte-${i}`}
                onClick={() => { setTeinte(i); faire(majObjet(pRef.current, objetChoisi.id, (o) => (o.type === "postit" ? { ...o, teinte: i } : o), maintenant())); }} />)}
            </span>
          )}
          {(objetChoisi.type === "texte" || objetChoisi.type === "postit") && <button className="btn discret" onClick={() => setEdition(objetChoisi.id)}>Écrire</button>}
          {(objetChoisi.type === "texte" || objetChoisi.type === "postit") && <button className="btn discret" onClick={() => basculerListe(objetChoisi.id)} data-tip="Chaque ligne devient une case à cocher"><ListChecks className="ico" />Liste</button>}
          <button className="btn discret" onClick={supprimerChoisi}>Supprimer</button>
        </div>
      )}
      {groupe.length > 0 && !lecture && !edition && (
        <div className="choix-planche" role="toolbar" aria-label="Éléments pris au lasso">
          <span className="t2" style={{ fontSize: "var(--fs-13)", padding: "0 8px" }}>{groupe.length} élément{groupe.length > 1 ? "s" : ""} · glisse l'un d'eux pour tout déplacer</span>
          <button className="btn discret" onClick={() => { faire(retirerObjets(pRef.current, groupe, maintenant())); setGroupe([]); }}>Supprimer</button>
          <button className="btn discret" onClick={() => setGroupe([])}>Fini</button>
        </div>
      )}
      {redresse.vue}

      {liste && (
        <aside className="liste-planche" aria-label="Éléments de la planche">
          <h2>Éléments ({p.objets.length})</h2>
          <ul>{p.objets.map((o) => <li key={o.id}><button onClick={() => { setChoisi(o.id); (surface.current?.querySelector(`[data-objet="${o.id}"]`) as HTMLElement | null)?.focus(); }}>{libelleObjet(o, titre)}</button></li>)}</ul>
          {p.fleches.length > 0 && <><h2>Liens ({p.fleches.length})</h2><ul>{p.fleches.map((f) => { const a = p.objets.find((o) => o.id === f.de), b = p.objets.find((o) => o.id === f.vers); return a && b ? <li key={f.id}>{libelleObjet(a, titre)} → {libelleObjet(b, titre)}</li> : null; })}</ul></>}
          <p className="t3">Au clavier : Tab pour passer d'un élément à l'autre, flèches pour le déplacer (Maj : plus loin), Entrée pour l'écrire, Suppr pour l'enlever.</p>
        </aside>
      )}

      <input ref={fichier} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importerImage(f); e.target.value = ""; }} />
      {dialogue === "renvoi" && (
        <ChoixNote etiquette="Relier une note" exclure={noteId} fermer={() => setDialogue(null)}
          choisir={(id) => { setDialogue(null); const c = centreVue(); poser({ id: nouvelId(), type: "renvoi", x: c.x - 120, y: c.y - 26, cible: { type: "note", id } }); }} />
      )}
      {dialogue === "source" && <DialogueSource fermer={() => setDialogue(null)} poser={(s) => { setDialogue(null); const c = centreVue(); poser({ id: nouvelId(), type: "source", x: c.x - 140, y: c.y - 60, ...s }); }} />}
      {dialogue === "note" && note && <DialogueVersNote p={p} noteId={noteId} fermer={() => setDialogue(null)} />}
    </div>
  );
}

function DialogueSource({ fermer, poser }: { fermer: () => void; poser: (s: { url: string; citation: string; auteur?: string }) => void }) {
  const [url, setUrl] = useState(""), [citation, setCitation] = useState(""), [auteur, setAuteur] = useState("");
  const urlOk = /^https?:\/\/\S+$/.test(url.trim()) && url.trim().length <= 500;
  return (
    <div className="voile" onPointerDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label="Ajouter une source" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); fermer(); } }}
        onSubmit={(e) => { e.preventDefault(); if (urlOk && citation.trim()) poser({ url: url.trim(), citation: citation.trim().slice(0, 2000), ...(auteur.trim() ? { auteur: auteur.trim().slice(0, 200) } : {}) }); }}>
        <h2>Source</h2>
        <label className="champ">Citation<textarea required autoFocus rows={3} maxLength={2000} value={citation} onChange={(e) => setCitation(e.target.value)} /></label>
        <label className="champ">Auteur ou site (facultatif)<input maxLength={200} value={auteur} onChange={(e) => setAuteur(e.target.value)} /></label>
        <label className="champ">Adresse<input inputMode="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={!!url && !urlOk} /></label>
        <p className="t3">L'adresse est gardée en texte pour la citer ; Grio ne charge rien depuis ce site.</p>
        <div className="actions-fiche"><button type="button" className="btn" onClick={fermer}>Annuler</button><button type="submit" className="btn principal" disabled={!urlOk || !citation.trim()}>Ajouter</button></div>
      </form>
    </div>
  );
}

/** « Transformer en note » : la liste s'ajoute à la note, les tâches sont proposées (cochées une à une). */
function DialogueVersNote({ p, noteId, fermer }: { p: DonneesPlanche; noteId: Id; fermer: () => void }) {
  const { etat, envoyer } = useEtat();
  const { liste, taches } = useMemo(() => versNote(p), [p]);
  const [gardees, setGardees] = useState<boolean[]>(() => taches.map(() => true));
  const note = etat.notes.find((n) => n.id === noteId);
  const valider = () => {
    if (!note) return;
    if (liste) envoyer({ type: "maj_note", id: noteId, texte: `${note.texte.trimEnd()}\n\n## Depuis la planche\n\n${liste}\n` });
    const choisies = taches.filter((_, i) => gardees[i]);
    for (const t of choisies) envoyer({ type: "creer_tache", tache: { id: nouvelId(), titre: t.slice(0, 200), etat: "a_faire", dependances: [], notionIds: [], assignees: [], ...(note.espaceId ? { espaceId: note.espaceId } : {}) } });
    annoncer(`${liste ? "Idées ajoutées à la note" : "Rien à ajouter à la note"}${choisies.length ? `, ${choisies.length} tâche${choisies.length > 1 ? "s" : ""} créée${choisies.length > 1 ? "s" : ""}` : ""}.`);
    fermer();
  };
  return (
    <div className="voile" onPointerDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue vers-note" role="dialog" aria-label="Transformer en note" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); fermer(); } }}>
        <h2>Transformer en note</h2>
        {liste ? <><p className="t3">Ajouté à la fin de la note, de haut en bas :</p><pre className="apercu-liste">{liste}</pre></> : <p className="t3">Aucune idée à ajouter.</p>}
        {taches.length > 0 && (
          <fieldset>
            <legend>Tâches proposées</legend>
            {taches.map((t, i) => (
              <label key={i} className="case"><input type="checkbox" checked={gardees[i] ?? false} onChange={(e) => setGardees((g) => g.map((v, j) => (j === i ? e.target.checked : v)))} />{t}</label>
            ))}
          </fieldset>
        )}
        <div className="actions-fiche"><button className="btn" onClick={fermer}>Annuler</button><button className="btn principal" autoFocus onClick={valider}>Ajouter</button></div>
      </div>
    </div>
  );
}

/** Aperçu cliquable dans la note : les boîtes de la planche, en miniature. */
export function ApercuPlanche({ noteId, ouvrir }: { noteId: Id; ouvrir: () => void }) {
  const { etat } = useEtat();
  const p = etat.planches?.find((x) => x.id === noteId);
  const b = p ? bornesPlanche(p) : null;
  if (!p || !b) return null;
  const n = p.objets.length;
  return (
    <button className="apercu-planche" onClick={ouvrir} aria-label={`Ouvrir la planche (${n} élément${n > 1 ? "s" : ""})`}>
      <svg viewBox={`${b.x - 20} ${b.y - 20} ${b.l + 40} ${b.h + 40}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {p.fleches.map((f) => { const s = segmentFleche(p, f); return s ? <line key={f.id} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} /> : null; })}
        {p.objets.map((o) => o.type === "trace" ? <path key={o.id} className="trace" d={cheminTrace(o)} />
          : (() => { const r = boiteObjet(o); return <rect key={o.id} className={o.type === "postit" ? `teinte-${o.teinte}` : o.type} x={r.x} y={r.y} width={r.l} height={r.h} rx={8} />; })())}
      </svg>
      <span>Planche · {n} élément{n > 1 ? "s" : ""}</span>
    </button>
  );
}
