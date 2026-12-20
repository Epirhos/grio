/**
 * Tampon (J43) : une marque dessinée au stylet (ou au doigt, à la souris) pour la couverture.
 * Stockée comme chemin SVG de commandes M/L seulement (validé par tamponValide) : rien d'exécutable.
 */
import { useRef, useState, type PointerEvent as EvPointeur } from "react";
import { LIMITES, simplifier, tamponValide } from "@grio/core";

const L = 240, H = 120;

export function DessinTampon({ d }: { d: string; }) {
  return <svg className="tampon" viewBox={`0 0 ${L} ${H}`} aria-hidden="true"><path d={d} /></svg>;
}

export function PadTampon({ initial, valider, annuler }: { initial?: string | undefined; valider: (d: string | undefined) => void; annuler: () => void }) {
  const [traits, setTraits] = useState<string[]>(() => (initial ? [initial] : []));
  const [enCours, setEnCours] = useState<Array<{ x: number; y: number }> | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const points = useRef<Array<{ x: number; y: number }> | null>(null);
  const pt = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(L, ((e.clientX - r.left) / r.width) * L)), y: Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H)) };
  };
  const chemin = (pts: Array<{ x: number; y: number }>) => {
    const s = simplifier(pts.map((q) => ({ ...q, p: 0.5 })), 0.7);
    return s.map((q, i) => `${i ? "L" : "M"}${Math.round(q.x * 10) / 10} ${Math.round(q.y * 10) / 10}`).join("") + (s.length === 1 ? `L${s[0]!.x + 0.1} ${s[0]!.y}` : "");
  };
  const d = traits.join("") + (enCours ? chemin(enCours) : "");
  const tropLong = d.length > LIMITES.tampon;
  const fin = () => { const pts = points.current; points.current = null; if (pts && pts.length) setTraits((t) => [...t, chemin(pts)]); setEnCours(null); };
  return (
    <div className="pad-tampon">
      <svg ref={svg} viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Zone de dessin du tampon"
        onPointerDown={(e: EvPointeur<SVGSVGElement>) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ } points.current = [pt(e)]; setEnCours(points.current); }}
        onPointerMove={(e) => { if (points.current) { points.current = [...points.current, pt(e)]; setEnCours(points.current); } }}
        onPointerUp={fin} onPointerCancel={fin}>
        <path d={d} />
      </svg>
      {tropLong && <p className="t3" role="alert">Tampon trop détaillé : efface un trait.</p>}
      <p className="t3">Dessine ta marque : initiales, signature, petit dessin. Elle apparaît sur ta couverture.</p>
      <div className="actions-fiche">
        <button className="btn discret" onClick={() => setTraits([])} disabled={!traits.length}>Effacer</button>
        <button className="btn discret" onClick={() => setTraits((t) => t.slice(0, -1))} disabled={!traits.length}>Annuler le dernier trait</button>
        <span className="espaceur" />
        <button className="btn" onClick={annuler}>Annuler</button>
        <button className="btn principal" disabled={tropLong} onClick={() => valider(traits.length && tamponValide(traits.join("")) ? traits.join("") : undefined)}>Garder</button>
      </div>
    </div>
  );
}
