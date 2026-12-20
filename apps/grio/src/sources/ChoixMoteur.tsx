/** Premier usage : choisir son moteur, sans option présélectionnée (Qwant, Ecosia, DuckDuckGo, Google). */
import { MOTEURS, type Moteur } from "@grio/core";
import { choisirMoteur } from "./etat";

export function ChoixMoteur({ choisi }: { choisi: (m: Moteur) => void }) {
  return (
    <div className="choix-moteur" role="group" aria-label="Moteur de recherche">
      <p className="t2">Avec quel moteur chercher ? Tu pourras changer dans Réglages.</p>
      <div className="rangee-boutons">
        {(Object.keys(MOTEURS) as Moteur[]).map((m) => (
          <button key={m} className="btn" onClick={() => { choisirMoteur(m); choisi(m); }}>{MOTEURS[m].nom}</button>
        ))}
      </div>
    </div>
  );
}
