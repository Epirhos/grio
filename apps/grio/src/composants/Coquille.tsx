import type { ReactNode } from "react";
import { BookOpen, CalendarDays, FileText, Layers, Moon, PenLine, Plus, Settings, Sun, SunMedium, CircleHelp } from "lucide-react";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { etatVide } from "../donnees/demo";
import { CreationEnLigne } from "./CreationEnLigne";
import { useState } from "react";
import type { Aller, Route } from "../navigation";
import { Marque, Pastille } from "./communs";
import { estSombre } from "../etat/apparence";
import { Trame } from "./Trame";
import { IconeEspace } from "./icones";
import { ouvrirGuide } from "../guide/Guide";
import type { VueGuide } from "@grio/core";

const vueGuide = (r: Route): VueGuide => (r.nom === "classeur" ? (r.onglet === "notes" ? "notes" : "classeur") : r.nom);
import { useApparence } from "./Apparence";

const PRINCIPALES = [
  { nom: "aujourdhui", libelle: "Aujourd'hui", Icone: SunMedium },
  { nom: "classeur", libelle: "Classeur", Icone: BookOpen },
  { nom: "notes", libelle: "Notes", Icone: FileText },
  { nom: "planning", libelle: "Planning", Icone: CalendarDays },
  { nom: "reviser", libelle: "Réviser", Icone: Layers },
] as const;

const MOBILE = PRINCIPALES.filter((p) => p.nom !== "notes");

function routePour(nom: (typeof PRINCIPALES)[number]["nom"]): Route {
  if (nom === "classeur") return { nom: "classeur", onglet: "cours" };
  if (nom === "notes") return { nom: "classeur", onglet: "notes" };
  return { nom };
}

/** La rubrique principale qui contient la route (une note ou un espace sont dans le Classeur). */
function rubrique(r: Route): string {
  if (r.nom === "classeur" && r.onglet === "notes") return "notes";
  if (r.nom === "taches") return "aujourdhui";
  return r.nom === "espace" || r.nom === "note" ? "classeur" : r.nom;
}

export function Coquille({ route, aller, ajouter, nouvelleNote, children }: { route: Route; aller: Aller; ajouter: () => void; nouvelleNote: () => void; children: ReactNode }) {
  const [quitterDemo, setQuitterDemo] = useState(false);
  const [creation, setCreation] = useState<null | "cours" | "activite">(null);
  const { etat, envoyer } = useEtat();
  const apparence = useApparence();
  const sombre = estSombre(etat.affichage ?? { theme: etat.theme === "dark" ? "sombre" : "clair", teinte: "neutre" });
  const actifs = etat.espaces.filter((e) => !e.archive);
  const matieres = actifs.filter((e) => !estActivite(e));
  const activites = actifs.filter(estActivite);
  const courant = rubrique(route);
  const espaceCourant = route.nom === "espace" ? route.id : null;

  const lien = (e: (typeof actifs)[number]) => (
    <button key={e.id} onClick={() => aller({ nom: "espace", id: e.id })} aria-current={espaceCourant === e.id ? "page" : undefined}>
      <Pastille espace={e} />
      <span className="nom-lien">{e.nom}</span>
      <IconeEspace id={e.icone} />
    </button>
  );

  return (
    <div className="app">
      <aside className="laterale" aria-label="Navigation">
        <div className="bandeau-trame"><Trame identite={apparence.identite} affichage={apparence.affichage} /></div>
        <div className="marque"><Marque />grio</div>
        <button className="marque-ajout" onClick={nouvelleNote}><PenLine className="ico" />Nouvelle note<span className="kbd">Ctrl N</span></button>
        <button className="ajout-secondaire" onClick={ajouter}><Plus className="ico" />Tâche ou créneau<span className="kbd">Ctrl Maj N</span></button>
        <nav className="nav">
          {PRINCIPALES.map(({ nom, libelle, Icone }) => (
            <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom && !espaceCourant ? "page" : undefined}>
              <Icone className="ico" />
              {libelle}
            </button>
          ))}
        </nav>
        <div className="etiquette groupe">
          <button onClick={() => aller({ nom: "classeur", onglet: "cours" })}>Cours</button>
          <button className="ajout-groupe" onClick={() => setCreation("cours")} aria-label="Nouveau cours"><Plus className="ico" style={{ width: 14, height: 14 }} /></button>
        </div>
        <nav className="nav">{matieres.map(lien)}{creation === "cours" && <CreationEnLigne genre="cours" fermer={() => setCreation(null)} />}</nav>
        <div className="etiquette groupe">
          <button onClick={() => aller({ nom: "classeur", onglet: "activites" })}>Activités</button>
          <button className="ajout-groupe" onClick={() => setCreation("activite")} aria-label="Nouvelle activité"><Plus className="ico" style={{ width: 14, height: 14 }} /></button>
        </div>
        <nav className="nav">{activites.map(lien)}{creation === "activite" && <CreationEnLigne genre="activite" fermer={() => setCreation(null)} />}</nav>
        <div className="pied">
          <button className="btn discret" onClick={() => window.dispatchEvent(new Event("grio:reglages"))}><Settings className="ico" />Réglages</button>
          <button className="btn icone discret" onClick={() => envoyer({ type: "theme", theme: sombre ? "light" : "dark" })} aria-label={sombre ? "Thème clair" : "Thème sombre"}>
            {sombre ? <Sun className="ico" /> : <Moon className="ico" />}
          </button>
        </div>
      </aside>

      <main className="principal-zone">
        <button className="bouton-aide" onClick={() => ouvrirGuide({ vue: vueGuide(route), panneau: true })} aria-label="Aide sur cet écran" title="Aide sur cet écran (F1 : tout le guide)"><CircleHelp className="ico" /></button>
        {etat.demo && (
          <div className="bandeau-demo" role="note">
            Démonstration : ces cours et activités sont des exemples.
            {quitterDemo ? (
              <>
                <span>Tout effacer et commencer avec les tiens ?</span>
                <button className="btn" onClick={() => { setQuitterDemo(false); envoyer({ type: "reinitialiser", etat: { ...etatVide(), theme: etat.theme } }); aller({ nom: "aujourdhui" }); }}>Oui, repartir de zéro</button>
                <button className="btn discret" onClick={() => setQuitterDemo(false)}>Non</button>
              </>
            ) : <button className="btn" onClick={() => setQuitterDemo(true)}>Commencer avec mes cours</button>}
          </div>
        )}
        {children}
      </main>

      <nav className="onglets" aria-label="Onglets">
        {/* Téléphone : pas de 5e onglet, les Notes sont un intercalaire du Classeur. */}
        {MOBILE.slice(0, 2).map(({ nom, libelle, Icone }) => (
          <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom || (nom === "classeur" && courant === "notes") ? "page" : undefined}>
            <Icone className="ico" />
            {libelle}
          </button>
        ))}
        <button className="nouveau" onClick={nouvelleNote} aria-label="Nouvelle note">
          <span><PenLine className="ico" /></span>
        </button>
        {MOBILE.slice(2).map(({ nom, libelle, Icone }) => (
          <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom ? "page" : undefined}>
            <Icone className="ico" />
            {libelle}
          </button>
        ))}
      </nav>
    </div>
  );
}
