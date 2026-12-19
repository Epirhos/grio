import type { CSSProperties } from "react";
import type { Espace } from "@grio/core";
import { couleurCss, estActivite } from "../etat/types";

/** Point plein pour une matière, anneau pour une activité. */
export function Pastille({ espace }: { espace: Pick<Espace, "type" | "couleur"> | undefined }) {
  if (!espace) return <span className="pastille" style={{ "--c": "var(--text-3)" } as CSSProperties} />;
  return (
    <span
      className={`pastille${estActivite(espace) ? " anneau" : ""}`}
      style={{ "--c": couleurCss(espace.couleur) } as CSSProperties}
      aria-hidden="true"
    />
  );
}

/** Marque Grio : le « # » tissé. */
export function Marque() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none">
        <path d="M3 8h18M3 16h18" stroke="currentColor" strokeWidth="3.4" />
        <path d="M8 3v18M16 3v18" stroke="var(--text)" strokeWidth="6.6" />
        <path d="M8 3v18M16 3v18" stroke="currentColor" strokeWidth="3.4" />
        <path d="M12.6 8h6.8M4.6 16h6.8" stroke="var(--text)" strokeWidth="6.6" />
        <path d="M11.4 8h9M3 16h9.6" stroke="currentColor" strokeWidth="3.4" />
      </g>
    </svg>
  );
}

export const varCouleur = (couleur: string | undefined) => ({ "--c": couleurCss(couleur) }) as CSSProperties;
