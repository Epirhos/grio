/**
 * Sous-tâches en arbre (3 niveaux au plus). Clavier : Entrée = étape suivante, Retour arrière
 * sur une étape vide = la retirer, Tab / Maj+Tab = décaler, Alt+↑/↓ = réordonner.
 * Tactile et stylet : tout est dans le menu « ··· » (aussi à l'appui long), rien ne dépend de Tab.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { enfantsTries, niveau, peutRattacher, PROFONDEUR_MAX, type Tache } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";

export function SousTaches({ racine }: { racine: Tache }) {
  const { etat, envoyer } = useEtat();
  const [focus, setFocus] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const taches = etat.taches;

  const nouvelle = (parentId: string, ordre: number) => {
    const id = nouvelId();
    envoyer({ type: "creer_tache", tache: {
      id, titre: "", parentId, ordre, dependances: [], etat: "a_faire", notionIds: [], assignees: [],
      ...(racine.espaceId ? { espaceId: racine.espaceId } : {}),
    } });
    setFocus(id);
  };

  /** Renuméroter les sœurs 0, 1, 2… puis appliquer `ordre` modifié. */
  const reordonner = (parentId: string, liste: Tache[]) =>
    liste.forEach((t, i) => { if (t.ordre !== i) envoyer({ type: "maj_tache", id: t.id, champs: { ordre: i } }); });

  const deplacer = (t: Tache, sens: -1 | 1) => {
    const soeurs = enfantsTries(taches, t.parentId!);
    const i = soeurs.findIndex((x) => x.id === t.id);
    const j = i + sens;
    if (j < 0 || j >= soeurs.length) return;
    const liste = [...soeurs];
    [liste[i], liste[j]] = [liste[j]!, liste[i]!];
    reordonner(t.parentId!, liste);
  };

  const decalerDroite = (t: Tache) => {
    const soeurs = enfantsTries(taches, t.parentId!);
    const prec = soeurs[soeurs.findIndex((x) => x.id === t.id) - 1];
    if (!prec || !peutRattacher(taches, t.id, prec.id)) return;
    envoyer({ type: "maj_tache", id: t.id, champs: { parentId: prec.id, ordre: enfantsTries(taches, prec.id).length } });
  };

  const decalerGauche = (t: Tache) => {
    const parent = taches.find((x) => x.id === t.parentId);
    if (!parent?.parentId) return; // déjà au premier niveau de sous-tâches
    const oncles = enfantsTries(taches, parent.parentId);
    const liste = oncles.filter((x) => x.id !== t.id);
    liste.splice(liste.findIndex((x) => x.id === parent.id) + 1, 0, t);
    envoyer({ type: "maj_tache", id: t.id, champs: { parentId: parent.parentId } });
    reordonner(parent.parentId, liste);
  };

  const retirer = (t: Tache, focusApres?: string) => {
    // Ses propres sous-étapes remontent d'un niveau plutôt que d'être perdues.
    envoyer({ type: "remplacer_taches", taches: etat.taches.filter((x) => x.id !== t.id).map((x) => x.parentId === t.id ? { ...x, parentId: t.parentId! } : x).map((x) => x.dependances.includes(t.id) ? { ...x, dependances: x.dependances.filter((d) => d !== t.id) } : x), creneaux: etat.creneaux });
    setFocus(focusApres ?? null);
  };

  const ligne = (t: Tache, prof: number): React.ReactNode => {
    const soeurs = enfantsTries(taches, t.parentId!);
    const i = soeurs.findIndex((x) => x.id === t.id);
    const prec = soeurs[i - 1];
    const fait = t.etat === "fait";
    return (
      <li key={t.id}>
        <Etape t={t} prof={prof} fait={fait} focus={focus === t.id} menuOuvert={menu === t.id}
          ouvrirMenu={() => setMenu(menu === t.id ? null : t.id)}
          cocher={() => envoyer({ type: "etat_tache", id: t.id, etat: fait ? "a_faire" : "fait" })}
          titre={(v) => envoyer({ type: "maj_tache", id: t.id, champs: { titre: v } })}
          clavier={(e, vide) => {
            if (e.key === "Enter") { e.preventDefault(); const suiv = soeurs[i + 1]; nouvelle(t.parentId!, suiv ? ((t.ordre ?? i) + (suiv.ordre ?? i + 1)) / 2 : (t.ordre ?? i) + 1); }
            else if (e.key === "Backspace" && vide) { e.preventDefault(); retirer(t, prec?.id ?? t.parentId); }
            else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); decalerDroite(t); setFocus(t.id); }
            else if (e.key === "Tab" && e.shiftKey) { e.preventDefault(); decalerGauche(t); setFocus(t.id); }
            else if (e.altKey && e.key === "ArrowUp") { e.preventDefault(); deplacer(t, -1); }
            else if (e.altKey && e.key === "ArrowDown") { e.preventDefault(); deplacer(t, 1); }
          }}
          actions={[
            { libelle: "Décaler à droite", Icone: ArrowRight, faire: () => decalerDroite(t), actif: !!prec && peutRattacher(taches, t.id, prec.id) },
            { libelle: "Décaler à gauche", Icone: ArrowLeft, faire: () => decalerGauche(t), actif: prof > 1 },
            { libelle: "Monter", Icone: ArrowUp, faire: () => deplacer(t, -1), actif: i > 0 },
            { libelle: "Descendre", Icone: ArrowDown, faire: () => deplacer(t, 1), actif: i < soeurs.length - 1 },
            { libelle: "Retirer l'étape", Icone: Trash2, faire: () => retirer(t), actif: true },
          ]}
          fermerMenu={() => setMenu(null)} />
        {enfantsTries(taches, t.id).length > 0 && <ul>{enfantsTries(taches, t.id).map((e) => ligne(e, prof + 1))}</ul>}
      </li>
    );
  };

  const premiers = enfantsTries(taches, racine.id);
  return (
    <div className="sous-taches">
      <ul className="arbre" aria-label="Étapes">{premiers.map((t) => ligne(t, 1))}</ul>
      <button className="btn discret ajout-etape" onClick={() => nouvelle(racine.id, premiers.length ? Math.max(...premiers.map((t, i) => t.ordre ?? i)) + 1 : 0)}>
        <Plus className="ico" />Ajouter une étape
      </button>
      {niveau(taches, racine.id) === 1 && premiers.length === 0 && <p className="t3 aide">Découpe en étapes : on démarre plus facilement une petite étape qu'une grosse tâche. {PROFONDEUR_MAX - 1} niveaux d'étapes au plus.</p>}
    </div>
  );
}

function Etape({ t, prof, fait, focus, menuOuvert, ouvrirMenu, fermerMenu, cocher, titre, clavier, actions }: {
  t: Tache; prof: number; fait: boolean; focus: boolean; menuOuvert: boolean;
  ouvrirMenu: () => void; fermerMenu: () => void; cocher: () => void; titre: (v: string) => void;
  clavier: (e: React.KeyboardEvent<HTMLInputElement>, vide: boolean) => void;
  actions: Array<{ libelle: string; Icone: typeof ArrowRight; faire: () => void; actif: boolean }>;
}) {
  const champ = useRef<HTMLInputElement>(null);
  const appui = useRef(0);
  useEffect(() => { if (focus) champ.current?.focus(); }, [focus]);
  return (
    <div className={`etape${fait ? " faite" : ""}`} data-prof={prof}
      onPointerDown={(e) => { if (e.pointerType === "touch") appui.current = window.setTimeout(ouvrirMenu, 500); }}
      onPointerUp={() => clearTimeout(appui.current)} onPointerMove={() => clearTimeout(appui.current)}>
      <button className="coche petite" role="checkbox" aria-checked={fait} aria-label={fait ? "Rouvrir l'étape" : "Marquer l'étape comme faite"} onClick={cocher}>
        {fait && <Check className="ico" style={{ width: 11, height: 11, strokeWidth: 2.5 }} />}
      </button>
      <input ref={champ} value={t.titre} placeholder="Étape" aria-label="Titre de l'étape" onChange={(e) => titre(e.target.value)} onKeyDown={(e) => clavier(e, !t.titre)} />
      <button className="btn icone discret menu-etape" onClick={ouvrirMenu} aria-label="Actions de l'étape" aria-expanded={menuOuvert}><MoreHorizontal className="ico" /></button>
      {menuOuvert && (
        <div className="flottant menu-actions" role="menu" onMouseLeave={fermerMenu}>
          {actions.map(({ libelle, Icone, faire, actif }) => (
            <button key={libelle} role="menuitem" disabled={!actif} onClick={() => { faire(); fermerMenu(); }}><Icone className="ico" />{libelle}</button>
          ))}
        </div>
      )}
    </div>
  );
}
