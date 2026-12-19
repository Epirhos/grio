import { useEffect, useState } from "react";

/** Message bref en bas d'écran (« Ajoutée à À planifier »). Lu par les lecteurs d'écran. */
export function annoncer(texte: string) {
  window.dispatchEvent(new CustomEvent("grio:annonce", { detail: texte }));
}

export function Annonce() {
  const [texte, setTexte] = useState("");
  useEffect(() => {
    let minuteur = 0;
    const ecouter = (e: Event) => {
      setTexte((e as CustomEvent<string>).detail);
      clearTimeout(minuteur);
      minuteur = window.setTimeout(() => setTexte(""), 3200);
    };
    window.addEventListener("grio:annonce", ecouter);
    return () => { window.removeEventListener("grio:annonce", ecouter); clearTimeout(minuteur); };
  }, []);
  return <div className={`annonce${texte ? " visible" : ""}`} role="status" aria-live="polite">{texte}</div>;
}
