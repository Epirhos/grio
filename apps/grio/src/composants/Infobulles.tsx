/**
 * Infobulles (J46) : une seule bulle pour toute l'app, sur tout élément `data-tip`.
 * Elle apparaît au survol (après un court délai) ou au focus clavier, en position fixe :
 * jamais coupée par une barre qui défile. Décorative : le nom du bouton reste dans aria-label.
 */
import { useEffect, useRef, useState } from "react";

interface Bulle { texte: string; touches?: string | undefined; x: number; y: number; dessous: boolean }

export function Infobulles() {
  const [bulle, setBulle] = useState<Bulle | null>(null);
  const minuteur = useRef(0);
  useEffect(() => {
    const montrer = (el: HTMLElement, delai: number) => {
      window.clearTimeout(minuteur.current);
      minuteur.current = window.setTimeout(() => {
        if (!el.isConnected) return;
        const r = el.getBoundingClientRect();
        const dessous = r.top < 56;
        setBulle({ texte: el.dataset.tip ?? "", touches: el.dataset.touches, x: r.left + r.width / 2, y: dessous ? r.bottom + 8 : r.top - 8, dessous });
      }, delai);
    };
    const cacher = () => { window.clearTimeout(minuteur.current); setBulle(null); };
    const survol = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tip]");
      if (el) montrer(el, 380); else cacher();
    };
    const focus = (e: FocusEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tip]");
      if (el && el.matches(":focus-visible")) montrer(el, 0); else cacher();
    };
    document.addEventListener("pointerover", survol);
    document.addEventListener("focusin", focus);
    document.addEventListener("pointerdown", cacher, true);
    window.addEventListener("scroll", cacher, true);
    window.addEventListener("keydown", cacher);
    return () => {
      document.removeEventListener("pointerover", survol); document.removeEventListener("focusin", focus);
      document.removeEventListener("pointerdown", cacher, true); window.removeEventListener("scroll", cacher, true); window.removeEventListener("keydown", cacher);
    };
  }, []);
  if (!bulle?.texte) return null;
  const x = Math.max(80, Math.min(window.innerWidth - 80, bulle.x));
  return (
    <div className={`infobulle${bulle.dessous ? " dessous" : ""}`} style={{ left: x, top: bulle.y }} aria-hidden="true">
      {bulle.texte}{bulle.touches && <kbd>{bulle.touches}</kbd>}
    </div>
  );
}
