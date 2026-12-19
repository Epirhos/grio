import { useEffect, useState } from "react";

interface ActionAnnonce { libelle: string; faire: () => void }

/**
 * Message bref en bas d'écran (« Ajoutée à À planifier »). Lu par les lecteurs d'écran.
 * Avec une action (ex. « Annuler »), il reste 8 s au lieu de 3,2 s.
 */
export function annoncer(texte: string, action?: ActionAnnonce) {
  window.dispatchEvent(new CustomEvent("grio:annonce", { detail: { texte, action } }));
}

export function Annonce() {
  const [msg, setMsg] = useState<{ texte: string; action?: ActionAnnonce | undefined } | null>(null);
  useEffect(() => {
    let minuteur = 0;
    const ecouter = (e: Event) => {
      const d = (e as CustomEvent<{ texte: string; action?: ActionAnnonce }>).detail;
      setMsg(d);
      clearTimeout(minuteur);
      minuteur = window.setTimeout(() => setMsg(null), d.action ? 8000 : 3200);
    };
    window.addEventListener("grio:annonce", ecouter);
    return () => { window.removeEventListener("grio:annonce", ecouter); clearTimeout(minuteur); };
  }, []);
  return (
    <div className={`annonce${msg ? " visible" : ""}${msg?.action ? " avec-action" : ""}`} role="status" aria-live="polite">
      {msg?.texte}
      {msg?.action && <button className="btn discret" onClick={() => { msg.action!.faire(); setMsg(null); }}>{msg.action.libelle}</button>}
    </div>
  );
}
