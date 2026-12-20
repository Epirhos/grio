/**
 * Applique l'apparence (J14, ADR 0012) à la racine du document, uniquement par variables CSS :
 * aucun composant ne contient de couleur. Une copie est gardée pour être appliquée avant
 * le premier affichage (pas de flash clair au lancement en sombre).
 */
import { AFFICHAGE_PAR_DEFAUT, IDENTITE_PAR_DEFAUT, affichageValide, encreDe, facteurTaille, identiteValide, melanger, surfaceTeintee, teinteDe, type Affichage, type Identite } from "@grio/core";

const TAILLES = [12, 13, 15, 17, 22, 28] as const;
/** Taille de police par défaut de l'appareil (réglage d'accessibilité du système), mesurée une fois. */
let policeSysteme: number | undefined;
function taillePoliceSysteme(): number {
  if (policeSysteme === undefined) {
    const sonde = document.createElement("span");
    sonde.style.cssText = "position:absolute;visibility:hidden;font-size:medium";
    document.body?.appendChild(sonde);
    policeSysteme = parseFloat(getComputedStyle(sonde).fontSize) || 16;
    sonde.remove();
  }
  return policeSysteme;
}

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
  // « Chez moi » (J43) : l'encre teinte la barre latérale et les en-têtes selon l'intensité choisie.
  const intensite = identite.intensite ?? "marquee";
  style.setProperty("--surface-marque", surfaceTeintee(s.surface, v.accent, intensite));
  style.setProperty("--selected", rgba(v.accent, (sombre ? 0.14 : 0.08) * (intensite === "vive" ? 1.6 : intensite === "sobre" ? 0.8 : 1.2)));
  style.setProperty("--separateur-marque", melanger(s.separateur, v.accent, intensite === "vive" ? 0.22 : intensite === "marquee" ? 0.12 : 0.04));
  const f = facteurTaille(affichage, document.body ? taillePoliceSysteme() : 16);
  for (const t of TAILLES) { if (f === 1) style.removeProperty(`--fs-${t}`); else style.setProperty(`--fs-${t}`, `${Math.round(t * f * 10) / 10}px`); }
  racine.dataset.densite = affichage.densite ?? "aeree";
  racine.style.colorScheme = sombre ? "dark" : "light";
  try { localStorage.setItem(CLE, JSON.stringify({ identite, affichage })); } catch { /* stockage plein : sans copie */ }
}

/** La dernière apparence connue, revalidée (fenêtres sans magasin : capture, compagnon). */
export function copieApparence(): { identite: Identite; affichage: Affichage } {
  try {
    const c = JSON.parse(localStorage.getItem(CLE) ?? "null") as { identite?: unknown; affichage?: unknown } | null;
    return { identite: identiteValide(c?.identite ?? {}), affichage: affichageValide(c?.affichage ?? {}) };
  } catch { return { identite: identiteValide({}), affichage: affichageValide({}) }; }
}
export const CLE_APPARENCE = CLE;

/** Avant le premier rendu : la dernière apparence connue. */
export function appliquerDepuisCopie() {
  const c = copieApparence();
  appliquer(c.identite, c.affichage);
}
