/**
 * Racine (J44, ADR 0041) : l'app réelle, ou la démo dans son bac à sable, jamais les deux.
 * Entrer : on enregistre l'état réel, on ferme le magasin réel, on ouvre un magasin d'exemple sans persistance.
 * Sortir : on rouvre le magasin réel, qui relit le coffre ; rien de la démo ne subsiste.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { App } from "../App";
import { FournisseurEtat, sauverAvantDemo } from "../etat/magasin";
import type { Etat } from "../etat/types";
import type { Route } from "../navigation";
import { etatDeDemo } from "../donnees/demo";
import { entrerBacASable, sortirBacASable } from "./bacasable";
import { allerVers, quitterDemo, type DemandeDemo } from "./commandes";

/** Données d'exemple : celles de la démo de premier lancement, avec une identité qui montre « Chez moi ». */
function etatBacASable(): Etat {
  const e = etatDeDemo();
  return {
    ...e, demo: false,
    identite: { encre: "sarcelle", police: "inter", papier: "seyes", graine: 41, modifieLe: new Date().toISOString(), prenom: "Camille", devise: "Un chapitre à la fois.", intensite: "marquee" },
  };
}

interface Etape { route?: Route; cible: string[]; titre: string; texte: string }
const ETAPES: Etape[] = [
  { route: { nom: "aujourdhui" }, cible: [".couverture"], titre: "Ton accueil", texte: "Chaque jour commence ici. La couverture est la tienne : prénom, devise, trame, tampon. Le crayon ouvre l'atelier." },
  { route: { nom: "aujourdhui" }, cible: [".prochain", ".page .bloc"], titre: "Un seul prochain pas", texte: "Grio te montre la prochaine chose à faire. « Commencer » lance un focus de 25 minutes." },
  { cible: [".marque-ajout", ".onglets .central", ".onglets button:nth-child(3)"], titre: "Prendre une note", texte: "L'action principale : une note de cours, au clavier ou au stylet (Ctrl N)." },
  { route: { nom: "classeur", onglet: "cours" }, cible: [".page .lignes", ".page"], titre: "Le Classeur", texte: "Tes cours et tes activités, chacun avec sa trame et son icône. Tout y est rangé." },
  { route: { nom: "planning" }, cible: [".grille-semaine", ".planning", ".page"], titre: "Le Planning", texte: "Ta semaine. Glisse une tâche dans un créneau libre et décide « si… alors » : c'est ce qui fait passer à l'action." },
  { route: { nom: "reviser" }, cible: [".page"], titre: "Réviser", texte: "Les questions de tes notes deviennent des cartes, revues au bon moment. Se tester est l'une des méthodes les plus efficaces." },
  { cible: [".bouton-aide"], titre: "Le guide, partout", texte: "Ce bouton « ? » explique l'écran où tu es. F1 ouvre le guide complet, avec toutes les fonctionnalités." },
  { cible: [".bandeau-bac-a-sable"], titre: "À toi de jouer", texte: "Explore librement : rien n'est enregistré, rien ne sort de l'appareil. « Quitter la démo » te ramène à tes données, intactes." },
];

function trouver(sel: string[]): HTMLElement | null {
  for (const s of sel) {
    const el = document.querySelector<HTMLElement>(s);
    if (el && el.getClientRects().length) return el;
  }
  return null;
}

/** Visite guidée : projecteur sur l'élément, bulle, clavier (flèches, Échap), sans animation si l'élève l'a demandé. */
function Visite({ fermer }: { fermer: () => void }) {
  const [i, setI] = useState(0);
  const [cadre, setCadre] = useState<DOMRect | null>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const e = ETAPES[i]!;
  const mesurer = useCallback(() => { const el = trouver(e.cible); setCadre(el ? el.getBoundingClientRect() : null); el?.scrollIntoView({ block: "nearest" }); }, [e]);
  useEffect(() => { if (e.route) allerVers(e.route); const t = setTimeout(mesurer, 250); return () => clearTimeout(t); }, [e, mesurer]);
  useLayoutEffect(() => { bulle.current?.focus(); }, [i]);
  useEffect(() => {
    window.addEventListener("resize", mesurer);
    const f = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); fermer(); }
      else if (ev.key === "ArrowRight") setI((x) => Math.min(ETAPES.length - 1, x + 1));
      else if (ev.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", f, true);
    return () => { window.removeEventListener("resize", mesurer); window.removeEventListener("keydown", f, true); };
  }, [fermer, mesurer]);
  const compact = window.matchMedia?.("(max-width:699px)").matches;
  const m = 8;
  const style = cadre && !compact
    ? { top: Math.min(window.innerHeight - 220, cadre.bottom + 14), left: Math.max(12, Math.min(window.innerWidth - 372, cadre.left)) }
    : undefined;
  return (
    <div className="visite" role="dialog" aria-modal="true" aria-label="Visite guidée">
      {cadre ? <div className="projecteur" style={{ top: cadre.top - m, left: cadre.left - m, width: cadre.width + 2 * m, height: cadre.height + 2 * m }} /> : <div className="voile-visite" />}
      <div ref={bulle} tabIndex={-1} className={`bulle-visite${compact ? " feuille" : ""}`} style={style} aria-live="polite">
        <span className="t3">Étape {i + 1} sur {ETAPES.length}</span>
        <h2>{e.titre}</h2>
        <p>{e.texte}</p>
        <div className="actions-visite">
          <button className="btn discret" onClick={fermer}>Quitter la visite</button>
          <span className="espaceur" />
          {i > 0 && <button className="btn" onClick={() => setI(i - 1)}>Précédent</button>}
          {i < ETAPES.length - 1 ? <button className="btn principal" onClick={() => setI(i + 1)}>Suivant</button> : <button className="btn principal" onClick={fermer}>Explorer</button>}
        </div>
      </div>
    </div>
  );
}

function BandeauBacASable() {
  return (
    <div className="bandeau-bac-a-sable" role="status">
      <span><b>Démo</b> · rien n'est enregistré<span className="suite-bandeau">, données d'exemple, rien ne sort de l'appareil</span>.</span>
      <button className="btn" onClick={quitterDemo}><X className="ico" />Quitter la démo</button>
    </div>
  );
}

export function Racine() {
  const [demo, setDemo] = useState<{ etat: Etat; visite: boolean; route?: Route | undefined } | null>(null);
  useEffect(() => {
    const entrer = (ev: Event) => {
      const d = (ev as CustomEvent<DemandeDemo>).detail ?? {};
      void sauverAvantDemo().then(() => {
        entrerBacASable();
        setDemo({ etat: etatBacASable(), visite: !!d.visite, route: d.route });
      });
    };
    const sortir = () => { setDemo(null); sortirBacASable(); history.replaceState({ route: { nom: "aujourdhui" } }, ""); };
    window.addEventListener("grio:demo", entrer);
    window.addEventListener("grio:demo-fin", sortir);
    return () => { window.removeEventListener("grio:demo", entrer); window.removeEventListener("grio:demo-fin", sortir); };
  }, []);
  useEffect(() => { if (demo?.route) { const r = demo.route; setTimeout(() => allerVers(r), 50); } }, [demo]);

  if (demo) {
    return (
      <FournisseurEtat key="demo" bacASable={demo.etat}>
        <div className="avec-bac-a-sable">
          <BandeauBacASable />
          <App />
        </div>
        {demo.visite && <Visite fermer={() => setDemo({ ...demo, visite: false, route: undefined })} />}
      </FournisseurEtat>
    );
  }
  return <FournisseurEtat key="reel"><App /></FournisseurEtat>;
}
