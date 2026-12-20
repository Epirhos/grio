/**
 * Applique l'apparence (J14, ADR 0012) à la racine du document, uniquement par variables CSS :
 * aucun composant ne contient de couleur. Une copie est gardée pour être appliquée avant
 * le premier affichage (pas de flash clair au lancement en sombre).
 */
import { AFFICHAGE_PAR_DEFAUT, IDENTITE_PAR_DEFAUT, affichageValide, encreDe, identiteValide, teinteDe, type Affichage, type Identite } from "@grio/core";

const CLE = "grio.apparence";
const sombreSysteme = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

export const estSombre = (a: Affichage) => (a.theme === "auto" ? sombreSysteme() : a.theme === "sombre");

const rgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const POLICES: Record<Identite["police"], string> = {
  inter: "var(--font)",
  literata: '"Literata", Georgia, serif',
  lexend: '"Lexend", var(--font)',
};

export function appliquer(identite: Identite = IDENTITE_PAR_DEFAUT, affichage: Affichage = AFFICHAGE_PAR_DEFAUT) {
  const racine = document.documentElement;
  const sombre = estSombre(affichage);
  const e = encreDe(identite.encre), t = teinteDe(affichage.teinte);
  const v = sombre ? e.sombre : e.clair, s = sombre ? t.sombre : t.clair;
  racine.dataset.theme = sombre ? "dark" : "light";
  const style = racine.style;
  style.setProperty("--accent", v.accent);
  style.setProperty("--on-accent", v.surAccent);
  style.setProperty("--selected", rgba(v.accent, sombre ? 0.14 : 0.08));
  style.setProperty("--bg", s.bg);
  style.setProperty("--surface", s.surface);
  style.setProperty("--surface-raised", s.eleve);
  style.setProperty("--separator", s.separateur);
  style.setProperty("--police-notes", POLICES[identite.police]);
  racine.style.colorScheme = sombre ? "dark" : "light";
  try { localStorage.setItem(CLE, JSON.stringify({ identite, affichage })); } catch { /* stockage plein : sans copie */ }
}

/** Avant le premier rendu : la dernière apparence connue. */
export function appliquerDepuisCopie() {
  try {
    const c = JSON.parse(localStorage.getItem(CLE) ?? "null") as { identite?: unknown; affichage?: unknown } | null;
    appliquer(identiteValide(c?.identite ?? {}), affichageValide(c?.affichage ?? {}));
  } catch { appliquer(); }
}
