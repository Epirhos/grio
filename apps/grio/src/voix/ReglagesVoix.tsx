/**
 * Réglages › Voix et compagnon (J45, ADR 0042) : où part la voix (dit en clair), l'accord pour le
 * service en ligne (retirable à tout moment), et le compagnon sur l'ordinateur.
 */
import { useEffect, useState } from "react";
import { aideClavier, type MoteurVoix } from "@grio/core";
import { accordEnLigne, enLigneDisponible, moteurActuel, plateforme, reglerAccordEnLigne } from "./moteurs";
import { compagnonActif, compagnonPossible, reglerCompagnon } from "../compagnon/useCompagnon";

const DIT: Record<MoteurVoix, string> = {
  appareil: "Sur ton téléphone, hors ligne : ta voix ne quitte pas l'appareil.",
  "en-ligne": "Service en ligne (accord donné) : ta voix part chez l'éditeur du service pour être écrite. Grio ne garde aucun son.",
  clavier: "Dictée de ton système : Grio n'envoie aucun son, il t'indique le geste.",
};

export function ReglagesVoix() {
  const [moteur, setMoteur] = useState<MoteurVoix>("clavier");
  const [accord, setAccord] = useState(accordEnLigne);
  const [compagnon, setCompagnon] = useState(compagnonActif);
  useEffect(() => {
    const maj = () => { setAccord(accordEnLigne()); void moteurActuel().then(setMoteur); };
    maj();
    window.addEventListener("grio:voix-reglage", maj);
    return () => window.removeEventListener("grio:voix-reglage", maj);
  }, []);
  const aide = aideClavier(plateforme);
  return (
    <div className="reglages-voix">
      <p className="t2">Le bouton micro dicte dans la capture, la saisie rapide, le focus, le compagnon et les notes. Le texte arrive en brouillon : tu relis, puis tu valides. Dis « virgule », « point à la ligne », « deux points »… pour ponctuer.</p>
      <p className="t3"><b>En ce moment :</b> {DIT[moteur]}{moteur === "clavier" && aide.touches ? ` (${aide.touches})` : ""}</p>
      {enLigneDisponible() && (
        <label className="interrupteur large">
          <input type="checkbox" checked={accord} onChange={(e) => reglerAccordEnLigne(e.target.checked)} />
          Autoriser le service de dictée en ligne de {plateforme === "windows" ? "Microsoft" : "mon navigateur"} (ma voix est envoyée pour être écrite)
        </label>
      )}
      {compagnonPossible() && (
        <>
          <label className="interrupteur large">
            <input type="checkbox" checked={compagnon} onChange={(e) => { setCompagnon(e.target.checked); void reglerCompagnon(e.target.checked).catch(() => {}); }} />
            Afficher le compagnon : prochain pas, minuteur de focus et capture, toujours visibles au-dessus des autres fenêtres
          </label>
          <p className="t3">Il se replie en pastille (le tiret), se déplace en le faisant glisser et ne montre aucune notification.</p>
        </>
      )}
    </div>
  );
}
