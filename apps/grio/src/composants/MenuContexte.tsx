/**
 * Menu du clic droit (J48) : un seul menu, partout, au clavier comme à la souris.
 * Appui long au doigt ou au stylet = clic droit (le navigateur émet « contextmenu »).
 */
import { useEffect, useRef, useState, type MouseEvent as EvSouris } from "react";

export interface ElementMenu { libelle: string; faire: () => void; doux?: boolean }
type Ouvert = { x: number; y: number; elements: ElementMenu[] };
let ouvrirGlobal: ((o: Ouvert) => void) | null = null;

/** À brancher sur onContextMenu. */
export function ouvrirMenu(e: EvSouris, elements: ElementMenu[]) {
  e.preventDefault(); e.stopPropagation();
  ouvrirGlobal?.({ x: e.clientX, y: e.clientY, elements });
}

export function MenuContexte() {
  const [o, setO] = useState<Ouvert | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ouvrirGlobal = setO; return () => { ouvrirGlobal = null; }; }, []);
  useEffect(() => {
    if (!o) return;
    ref.current?.querySelector("button")?.focus();
    const fermer = (e: Event) => { if (!(e.target instanceof Node && ref.current?.contains(e.target))) setO(null); };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setO(null); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const bs = Array.from(ref.current?.querySelectorAll("button") ?? []);
        const i = bs.indexOf(document.activeElement as HTMLButtonElement);
        bs[(i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length]?.focus();
      }
    };
    window.addEventListener("pointerdown", fermer, true);
    window.addEventListener("keydown", touche, true);
    window.addEventListener("blur", () => setO(null), { once: true });
    return () => { window.removeEventListener("pointerdown", fermer, true); window.removeEventListener("keydown", touche, true); };
  }, [o]);
  if (!o) return null;
  const x = Math.min(o.x, window.innerWidth - 220), y = Math.min(o.y, window.innerHeight - 40 * o.elements.length - 16);
  return (
    <div ref={ref} className="flottant menu menu-contexte" role="menu" style={{ left: x, top: y }}>
      {o.elements.map((el) => (
        <button key={el.libelle} role="menuitem" className={el.doux ? "danger-doux" : undefined} onClick={() => { setO(null); el.faire(); }}>{el.libelle}</button>
      ))}
    </div>
  );
}
