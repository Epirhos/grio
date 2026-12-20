/**
 * Fenêtre de capture (J19, ADR 0016) : une ligne, une bascule visible Idée / Tâche.
 * Elle ne lit aucune donnée de l'élève ; elle dépose le texte dans la file native et se cache.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { analyserSaisie, genreCapture } from "@grio/core";
import { dateLocale, heureCourte, jourCourt } from "../donnees/temps";
import { BoutonMicro, insererDansChamp } from "../voix/BoutonMicro";

export function FenetreCapture() {
  const [texte, setTexte] = useState("");
  const [choix, setChoix] = useState<"idee" | "tache" | null>(null);
  const [erreur, setErreur] = useState("");
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = listen("grio://capture-ouverte", () => { setErreur(""); champ.current?.focus(); champ.current?.select(); });
    return () => { void p.then((f) => f()); };
  }, []);

  const analyse = useMemo(() => analyserSaisie(texte, { aujourdhui: dateLocale(), heureActuelle: heureCourte(new Date().toISOString()), espaces: [] }), [texte]);
  const auto = genreCapture(analyse) === "idee" ? "idee" : "tache";
  const genre = choix ?? auto;
  const comprise = analyse.echeance ? `${jourCourt(analyse.echeance.date)} ${analyse.echeance.heure}` : analyse.date ? `${jourCourt(analyse.date)}${analyse.debut ? ` ${analyse.debut}` : ""}` : "";

  const cacher = () => { setTexte(""); setChoix(null); void invoke("cacher_capture"); };
  const envoyer = async () => {
    if (!texte.trim()) return;
    try {
      await invoke("capture_soumettre", { texte: texte.replace(/\s+/g, " ").trim(), genre });
      cacher();
    } catch (e) { setErreur(typeof e === "string" ? e : "Enregistrement impossible."); }
  };

  return (
    <form className="fenetre-capture" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.preventDefault(); cacher(); }
        if (e.key === "Tab") { e.preventDefault(); setChoix(genre === "idee" ? "tache" : "idee"); }
      }}>
      <input ref={champ} autoFocus value={texte} maxLength={2000} spellCheck aria-label="Capturer"
        placeholder="Une idée, une tâche, un rappel…" onChange={(e) => setTexte(e.target.value)} />
      <BoutonMicro className="micro-capture" champ={() => champ.current} avant={() => texte.slice(0, champ.current?.selectionStart ?? texte.length)}
        inserer={(t) => insererDansChamp(champ.current, texte, t, setTexte)} />
      <div className="pied-capture">
        <div className="segments petit" role="radiogroup" aria-label="Ce que c'est (Tab pour changer)">
          <button type="button" role="radio" aria-checked={genre === "idee"} onClick={() => setChoix("idee")}>Idée</button>
          <button type="button" role="radio" aria-checked={genre === "tache"} onClick={() => setChoix("tache")}>Tâche</button>
        </div>
        <span className="t3">{erreur || (genre === "tache" ? (comprise ? `Pour ${comprise}` : "Sans date : à planifier") : "Dans « Idées du jour », à ranger")}</span>
        <span className="t3 touches">Entrée · Échap · Tab</span>
      </div>
    </form>
  );
}
