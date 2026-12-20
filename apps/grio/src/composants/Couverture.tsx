/**
 * Couverture d'Aujourd'hui (J43, ADR 0040) : la trame de l'élève en grand, son prénom, sa devise, son tampon.
 * Le crayon ouvre l'atelier « Chez moi ». Rien de tout cela n'est transmis à un assistant IA.
 */
import type { ReactNode } from "react";
import { Pencil } from "lucide-react";
import { useApparence } from "./Apparence";
import { Trame } from "./Trame";
import { DessinTampon } from "./Tampon";
import { dateLocale, jourLong } from "../donnees/temps";

export const ouvrirAtelier = (section?: string) => window.dispatchEvent(new CustomEvent("grio:atelier", { detail: { section } }));

export function salutation(h = new Date().getHours()) {
  return h >= 18 || h < 4 ? "Bonsoir" : "Bonjour";
}

export function Couverture({ actions }: { actions?: ReactNode }) {
  const { identite, affichage } = useApparence();
  return (
    <header className="couverture">
      <div className="tissu"><Trame identite={identite} affichage={affichage} cellule={4} /></div>
      <div className="etiquette-couverture">
        <h1>{salutation()}{identite.prenom ? `, ${identite.prenom}` : ""}</h1>
        <p className="sous-titre">Aujourd'hui, {jourLong(dateLocale()).replace(/^./, (c) => c.toLowerCase())}</p>
        {identite.devise && <p className="devise">{identite.devise}</p>}
      </div>
      {identite.tampon && <DessinTampon d={identite.tampon} />}
      <div className="actions-couverture">
        {actions}
        <button className="btn icone crayon" onClick={() => ouvrirAtelier("couverture")} aria-label="Personnaliser ma couverture" title="Personnaliser">
          <Pencil className="ico" />
        </button>
      </div>
    </header>
  );
}
