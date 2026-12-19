import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@grio/ui/tokens.css";
import "./styles.css";
import { App } from "./App";
import { FournisseurEtat } from "./etat/magasin";

const racine = document.getElementById("racine");
if (!racine) throw new Error("Élément #racine introuvable");

createRoot(racine).render(
  <StrictMode>
    <FournisseurEtat>
      <App />
    </FournisseurEtat>
  </StrictMode>,
);
