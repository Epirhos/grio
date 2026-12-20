/**
 * Compagnon (J45, ADR 0042) : la petite fenêtre toujours visible pendant qu'on travaille.
 * Prochain pas, minuteur de focus, idées mises de côté, capture en un geste (clavier ou voix).
 * Il ne lit pas le coffre : il reçoit une vue réduite de la fenêtre principale et renvoie des actions fermées.
 * Replié, c'est une pastille tissée qui montre le temps restant ; aucune notification, aucun son hors dictée.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ArrowUpRight, Check, Minus, Play, Square, CornerDownLeft } from "lucide-react";
import { analyserSaisie, genreCapture, minuteur, restantFocus, resumeCompagnon, vueCompagnonValide, type VueCompagnon } from "@grio/core";
import { Trame } from "../composants/Trame";
import { CLE_APPARENCE, appliquer, copieApparence } from "../etat/apparence";
import { dateLocale, heureCourte } from "../donnees/temps";
import { BoutonMicro, insererDansChamp } from "../voix/BoutonMicro";

const CLE_REPLI = "grio.compagnonReplie";
const action = (a: "demander" | "focus_demarrer" | "focus_terminer" | "ouvrir") => invoke("compagnon_action", { action: a }).catch(() => {});

function useMaintenant(actif: boolean) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    if (!actif) return;
    // Une mise à jour par seconde seulement quand un minuteur tourne ; rien sinon (≈ 0 % de processeur).
    const id = window.setInterval(() => setT(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [actif]);
  return t;
}

export function Compagnon() {
  const [vue, setVue] = useState<VueCompagnon | null>(null);
  const [apparence, setApparence] = useState(copieApparence);
  const [replie, setReplie] = useState(() => localStorage.getItem(CLE_REPLI) === "1");
  const [texte, setTexte] = useState("");
  const [choix, setChoix] = useState<"idee" | "tache" | null>(null);
  const [retour, setRetour] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const maintenant = useMaintenant(!!vue?.focus);

  useEffect(() => {
    document.documentElement.classList.add("fenetre-compagnon");
    const p = listen("grio://compagnon-vue", (e) => { const v = vueCompagnonValide(e.payload); if (v) setVue(v); });
    void action("demander");
    // L'apparence suit la fenêtre principale (même stockage local).
    const stockage = (e: StorageEvent) => { if (e.key === CLE_APPARENCE) { const c = copieApparence(); appliquer(c.identite, c.affichage); setApparence(c); } };
    window.addEventListener("storage", stockage);
    return () => { void p.then((f) => f()); window.removeEventListener("storage", stockage); };
  }, []);
  useEffect(() => { localStorage.setItem(CLE_REPLI, replie ? "1" : "0"); void invoke("compagnon_taille", { replie }).catch(() => {}); }, [replie]);

  const analyse = useMemo(() => analyserSaisie(texte, { aujourdhui: dateLocale(), heureActuelle: heureCourte(new Date().toISOString()), espaces: [] }), [texte]);
  const genre = choix ?? (genreCapture(analyse) === "idee" ? "idee" : "tache");

  const capturer = async () => {
    const t = texte.replace(/\s+/g, " ").trim();
    if (!t) return;
    try {
      await invoke("capture_soumettre", { texte: t, genre });
      setTexte(""); setChoix(null);
      setRetour(genre === "idee" ? "Idée gardée." : "Tâche ajoutée.");
      window.setTimeout(() => setRetour(""), 2500);
    } catch (e) { setRetour(typeof e === "string" ? e : "Enregistrement impossible."); }
  };

  const focus = vue?.focus;
  const restant = focus ? restantFocus(focus, maintenant) : 0;
  const progres = focus ? 1 - restant / (focus.minutes * 60) : 0;

  if (replie) return <Pastille progres={progres} restant={focus ? restant : null} deplier={() => setReplie(false)} resume={vue ? resumeCompagnon(vue, maintenant) : "Grio"} apparence={apparence} />;

  return (
    <div className="compagnon" role="region" aria-label="Compagnon Grio">
      <header className="tete-compagnon" data-tauri-drag-region>
        <span className="bande-compagnon" data-tauri-drag-region aria-hidden="true"><Trame identite={apparence.identite} affichage={apparence.affichage} cellule={3} /></span>
        <span className="nom-compagnon" data-tauri-drag-region>{apparence.identite.prenom ? `${apparence.identite.prenom} · grio` : "grio"}</span>
        <button className="btn icone discret" onClick={() => void action("ouvrir")} aria-label="Ouvrir Grio" title="Ouvrir Grio"><ArrowUpRight className="ico" /></button>
        <button className="btn icone discret" onClick={() => setReplie(true)} aria-label="Replier en pastille" title="Replier"><Minus className="ico" /></button>
      </header>

      <section className="pas-compagnon" aria-live="polite">
        {focus ? (
          <>
            <span className="etiquette">Focus · {focus.titre}</span>
            <div className="ligne-focus">
              <span className="minuteur-compagnon" role="timer" aria-label={`${Math.ceil(restant / 60)} minutes restantes`}>{restant ? minuteur(restant) : "Terminé"}</span>
              <span className="jauge" aria-hidden="true"><span style={{ width: `${Math.round(progres * 100)}%` }} /></span>
              <button className="btn" onClick={() => void action("focus_terminer")}><Square className="ico" />{restant ? "Arrêter" : "Fini"}</button>
            </div>
          </>
        ) : vue?.prochain ? (
          <>
            <span className="etiquette"><span className="point" style={vue.prochain.couleur ? { background: `var(--subject-${vue.prochain.couleur})` } : undefined} />Prochain pas · {heureCourte(vue.prochain.debut)}–{heureCourte(vue.prochain.fin)}</span>
            <div className="ligne-focus">
              <b className="titre-pas" title={vue.prochain.titre}>{vue.prochain.titre}</b>
              <button className="btn principal" onClick={() => void action("focus_demarrer")}><Play className="ico" />Focus</button>
            </div>
          </>
        ) : (
          <>
            <span className="etiquette">Prochain pas</span>
            <p className="t3 vide-compagnon">{vue ? "Rien de prévu. Capture ce qui te passe par la tête." : "Ouvre Grio pour voir ton prochain pas."}</p>
          </>
        )}
      </section>

      <form className="capture-compagnon" onSubmit={(e) => { e.preventDefault(); void capturer(); }}
        onKeyDown={(e) => { if (e.key === "Tab" && texte) { e.preventDefault(); setChoix(genre === "idee" ? "tache" : "idee"); } if (e.key === "Escape") { setTexte(""); setChoix(null); } }}>
        <input ref={champ} value={texte} maxLength={2000} spellCheck aria-label="Capturer une idée ou une tâche" placeholder={focus ? "Une idée à mettre de côté…" : "Une idée, une tâche…"}
          onChange={(e) => { setTexte(e.target.value); setRetour(""); }} />
        <BoutonMicro ancre="haut" champ={() => champ.current} avant={() => texte.slice(0, champ.current?.selectionStart ?? texte.length)}
          inserer={(t) => insererDansChamp(champ.current, texte, t, setTexte)} />
        <button className="btn icone" type="submit" disabled={!texte.trim()} aria-label="Enregistrer la capture"><CornerDownLeft className="ico" /></button>
      </form>
      <footer className="pied-compagnon">
        <span role="status" aria-atomic="true">{retour || (texte ? (genre === "idee" ? "Idée · Tab pour une tâche" : "Tâche · Tab pour une idée") : vue ? `${vue.idees ? `${vue.idees} idée${vue.idees > 1 ? "s" : ""} de côté · ` : ""}${vue.aFaire} à faire cette semaine` : "")}</span>
      </footer>
    </div>
  );
}

/** Pastille repliée : un anneau tissé qui se remplit avec le focus. Glisser = déplacer, toucher = déplier. */
function Pastille({ progres, restant, deplier, resume, apparence }: { progres: number; restant: number | null; deplier: () => void; resume: string; apparence: ReturnType<typeof copieApparence> }) {
  const depart = useRef<{ x: number; y: number } | null>(null);
  const r = 30, c = 2 * Math.PI * r;
  return (
    <button className="pastille-compagnon" aria-label={`${resume} Déplier le compagnon.`} title={resume}
      onPointerDown={(e) => { depart.current = { x: e.screenX, y: e.screenY }; }}
      onPointerMove={(e) => {
        const d = depart.current;
        if (d && Math.hypot(e.screenX - d.x, e.screenY - d.y) > 4) { depart.current = null; void getCurrentWindow().startDragging().catch(() => {}); }
      }}
      onPointerUp={() => { if (depart.current) deplier(); depart.current = null; }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); deplier(); } }}>
      <span className="fond-pastille" aria-hidden="true"><Trame identite={apparence.identite} affichage={apparence.affichage} cellule={2} /></span>
      <svg className="anneau-pastille" viewBox="0 0 68 68" aria-hidden="true">
        <circle cx="34" cy="34" r={r} className="anneau-fond" />
        {restant !== null && <circle cx="34" cy="34" r={r} className="anneau-progres" strokeDasharray={c} strokeDashoffset={c * (1 - progres)} transform="rotate(-90 34 34)" />}
      </svg>
      <span className="centre-pastille">{restant !== null ? (restant ? Math.ceil(restant / 60) : <Check className="ico" />) : "g"}</span>
    </button>
  );
}
