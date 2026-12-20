import { useState } from "react";
import { ocrAuto, reglerOcrAuto } from "./pieces";

/** Réglage J26 : lire le texte des photos automatiquement (sur l'appareil, jamais en ligne). */
export function ReglagesPhotos() {
  const [oui, setOui] = useState(ocrAuto);
  return (
    <div className="reglages-capture">
      <label className="interrupteur large">
        <input type="checkbox" checked={oui} onChange={(e) => { setOui(e.target.checked); reglerOcrAuto(e.target.checked); }} />
        Lire le texte des photos automatiquement
      </label>
      <p className="t3">La lecture se fait sur cet appareil, rien n'est envoyé en ligne. La photo reste dans la note, sans sa position GPS.</p>
    </div>
  );
}
