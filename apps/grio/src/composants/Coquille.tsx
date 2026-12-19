import type { ReactNode } from "react";
import { BookOpen, CalendarDays, Layers, Moon, Plus, Sun, SunMedium, ChevronRight } from "lucide-react";
import { useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import type { Aller, Route } from "../navigation";
import { Marque, Pastille } from "./communs";

const PRINCIPALES = [
  { nom: "aujourdhui", libelle: "Aujourd'hui", Icone: SunMedium },
  { nom: "classeur", libelle: "Classeur", Icone: BookOpen },
  { nom: "planning", libelle: "Planning", Icone: CalendarDays },
  { nom: "reviser", libelle: "Réviser", Icone: Layers },
] as const;

function routePour(nom: (typeof PRINCIPALES)[number]["nom"]): Route {
  return nom === "classeur" ? { nom: "classeur", onglet: "cours" } : { nom };
}

/** La rubrique principale qui contient la route (une note ou un espace sont dans le Classeur). */
function rubrique(r: Route): string {
  return r.nom === "espace" || r.nom === "note" ? "classeur" : r.nom;
}

export function Coquille({ route, aller, ajouter, children }: { route: Route; aller: Aller; ajouter: () => void; children: ReactNode }) {
  const { etat, envoyer } = useEtat();
  const actifs = etat.espaces.filter((e) => !e.archive);
  const matieres = actifs.filter((e) => !estActivite(e));
  const activites = actifs.filter(estActivite);
  const courant = rubrique(route);
  const espaceCourant = route.nom === "espace" ? route.id : null;

  const lien = (e: (typeof actifs)[number]) => (
    <button key={e.id} onClick={() => aller({ nom: "espace", id: e.id })} aria-current={espaceCourant === e.id ? "page" : undefined}>
      <Pastille espace={e} />
      {e.nom}
    </button>
  );

  return (
    <div className="app">
      <aside className="laterale" aria-label="Navigation">
        <div className="marque"><Marque />grio</div>
        <button className="marque-ajout" onClick={ajouter}><Plus className="ico" />Ajouter<span className="kbd">Ctrl N</span></button>
        <nav className="nav">
          {PRINCIPALES.map(({ nom, libelle, Icone }) => (
            <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom && !espaceCourant ? "page" : undefined}>
              <Icone className="ico" />
              {libelle}
            </button>
          ))}
        </nav>
        <p className="etiquette groupe">Matières</p>
        <nav className="nav">{matieres.map(lien)}</nav>
        <button className="etiquette groupe" onClick={() => aller({ nom: "classeur", onglet: "activites" })}>
          Activités <ChevronRight className="ico" style={{ width: 14, height: 14 }} />
        </button>
        <nav className="nav">{activites.map(lien)}</nav>
        <div className="pied">
          <button className="btn discret" onClick={() => envoyer({ type: "theme", theme: etat.theme === "dark" ? "light" : "dark" })}>
            {etat.theme === "dark" ? <Sun className="ico" /> : <Moon className="ico" />}
            {etat.theme === "dark" ? "Thème clair" : "Thème sombre"}
          </button>
        </div>
      </aside>

      <main className="principal-zone">{children}</main>

      <nav className="onglets" aria-label="Onglets">
        {PRINCIPALES.slice(0, 2).map(({ nom, libelle, Icone }) => (
          <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom ? "page" : undefined}>
            <Icone className="ico" />
            {libelle}
          </button>
        ))}
        <button className="nouveau" onClick={ajouter} aria-label="Ajouter une tâche, un créneau ou une note">
          <span><Plus className="ico" /></span>
        </button>
        {PRINCIPALES.slice(2).map(({ nom, libelle, Icone }) => (
          <button key={nom} onClick={() => aller(routePour(nom))} aria-current={courant === nom ? "page" : undefined}>
            <Icone className="ico" />
            {libelle}
          </button>
        ))}
      </nav>
    </div>
  );
}
