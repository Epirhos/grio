/** Réglages › Sources (J20) : moteur de recherche, effacer les données de navigation. */
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MOTEURS, type Moteur } from "@grio/core";
import { annoncer } from "../composants/Annonce";
import { choisirMoteur, moteurChoisi } from "./etat";

export function ReglagesSources() {
  const [m, setM] = useState(moteurChoisi);
  return (
    <div className="reglages-capture">
      <p className="t2">Sources ouvre un site à côté de ta note. Grio ne garde aucun historique ; les cookies des sites restent dans un profil séparé.</p>
      <div className="segments petit" role="radiogroup" aria-label="Moteur de recherche">
        {(Object.keys(MOTEURS) as Moteur[]).map((k) => (
          <button key={k} role="radio" aria-checked={m === k} onClick={() => { choisirMoteur(k); setM(k); }}>{MOTEURS[k].nom}</button>
        ))}
      </div>
      <div className="rangee-boutons">
        <button className="btn" onClick={() => void invoke("sources_effacer_donnees")
          .then(() => annoncer("Données de navigation effacées (cookies, connexions, cache). Tes notes ne sont pas touchées."))
          .catch((e) => annoncer(typeof e === "string" ? e : "Effacement impossible."))}>Effacer les données de navigation</button>
      </div>
    </div>
  );
}
