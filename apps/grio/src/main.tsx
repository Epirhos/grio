import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
// Polices des notes : embarquées (aucune police distante), latin + latin-ext, 2 graisses.
import "@fontsource/literata/latin-400.css";
import "@fontsource/literata/latin-ext-400.css";
import "@fontsource/literata/latin-600.css";
import "@fontsource/lexend/latin-400.css";
import "@fontsource/lexend/latin-ext-400.css";
import "@fontsource/lexend/latin-600.css";
// Formules (J18) : KaTeX et ses polices, embarqués.
import "katex/dist/katex.min.css";
import "@grio/ui/tokens.css";
import "./styles.css";
import { App } from "./App";
import { FenetreCapture } from "./capture/FenetreCapture";
import { FournisseurEtat } from "./etat/magasin";
import { appliquerDepuisCopie } from "./etat/apparence";

appliquerDepuisCopie();

const racine = document.getElementById("racine");
if (!racine) throw new Error("Élément #racine introuvable");

/** Fenêtre de capture (J19) : même page, aucun accès aux données (pas de magasin). */
const etiquette = (window as unknown as { __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } } })
  .__TAURI_INTERNALS__?.metadata?.currentWindow?.label;

createRoot(racine).render(
  <StrictMode>
    {etiquette === "capture" ? <FenetreCapture /> : (
      <FournisseurEtat>
        <App />
      </FournisseurEtat>
    )}
  </StrictMode>,
);
