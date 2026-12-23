import { useBesoin } from "../durees/durees";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReperesDuJour } from "../publications/Publications";
import type { Aller } from "../navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CalendarCheck, CalendarSearch, Pencil, Copy, LayoutTemplate, Repeat, ClipboardPaste, Plus, Trash2, X } from "lucide-react";
import {
  ajouterJours, appliquer as appliquerChangement, changement, etendreAuxSuivantes, suivantesDeSerie, collerJour, collerSemaine, conflits, copier, deplacer, dureeMinutes as dureeMurale, equilibre,
  agendasDe, chevauchementsSignales, filtrerParAgendas, plusieursAgendas, AGENDA_MANUEL,
  filtrerParVue, vueEtendue, vueDEspace, lundiDe, pasAvant, placerTache, redimensionner, repeterCreneaux, voies, vuesParDefaut,
  type Changement, type Creneau, type PressePapier, type Vue,
} from "@grio/core";
import { useGlisser, useHistorique, type Depot } from "./editionPlanning";
import { nouvelId, useEtat } from "../etat/magasin";
import { ouvrirRevue } from "../revue/Revue";
import { PanneauSemaineType } from "./SemaineType";
import { GrilleMois, joursDuMois, moisDeSemaine, moisDecale, nomDuMois } from "./Mois";
import { demandePlacement } from "../navigation";
import { couleurCss, estActivite, PREFERENCES_PAR_DEFAUT } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import { BoutonImport } from "../composants/ImportIcs";
import { SuiviAbonnements } from "../composants/SuiviAbonnements";
import { enHeures, minutesPlanifiees, ouverte, TacheLigne } from "../composants/TacheLigne";
import {
  dateLocale, dateLocaleDe, decalageLocal, heureCourte, heureDecimale, isoLocal, jourAbrege, jourCourt,
  joursDeLaSemaine, lundiCourant, numeroDuJour,
} from "../donnees/temps";

// Journée entière (J48) : 0 h – 24 h, assez compacte pour tenir sans défiler.
const DEBUT = 0, FIN = 24;
/** Hauteur d'une heure : la journée tient dans la fenêtre (entre 22 et 40 px). */
function usePxHeure() {
  const calc = () => Math.max(20, Math.min(40, Math.floor((window.innerHeight - 290) / 24)));
  const [px, setPx] = useState(calc);
  useEffect(() => { const f = () => setPx(calc()); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return px;
}
/** Heure courante qui avance d'elle-même (repère « maintenant »). */
function useMinuteCourante() {
  const [m, setM] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setM(new Date()), 60000); return () => clearInterval(t); }, []);
  return m;
}
const JOURS_SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourLongSemaine = (iso: string) => JOURS_SEMAINE[new Date(`${dateLocaleDe(iso)}T12:00:00`).getDay()]!;
type Faire = (ch: Changement, texte?: string, repeter?: string[]) => void;
/** Une occurrence de série avant et après un geste (après absent = supprimée). */
interface Paire { avant: Creneau; apres: Creneau | null }
/** « dans 3 semaines », « il y a 2 semaines » : on sait où l'on est dans le temps. */
const ecartSemaines = (lundi: string) => {
  const n = Math.round((Date.parse(`${lundi}T12:00:00`) - Date.parse(`${lundiCourant()}T12:00:00`)) / (7 * 86400000));
  const a = Math.abs(n);
  return n > 0 ? `dans ${a} semaine${a > 1 ? "s" : ""}` : `il y a ${a} semaine${a > 1 ? "s" : ""}`;
};
const heureMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const minHeure = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export function Planning({ aller }: { aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const [lundi, setLundi] = useState(lundiCourant());
  /** Échelle (J51) : la semaine pour agir, le mois pour voir loin. Gardée le temps de la session. */
  const [echelle, setEchelleBrute] = useState<"semaine" | "mois">(() => sessionStorage.getItem("grio.planning.echelle") === "mois" ? "mois" : "semaine");
  const setEchelle = (e: "semaine" | "mois") => { sessionStorage.setItem("grio.planning.echelle", e); setEchelleBrute(e); };
  const [mois, setMois] = useState(() => moisDeSemaine(lundiCourant()));
  const enMois = echelle === "mois";
  const PX_HEURE = usePxHeure();
  const maintenant = useMinuteCourante();
  /** Créneau en cours de modification (sélection unique, double-clic ou « Modifier »). */
  const [edite, setEdite] = useState<Creneau | null>(null);
  const [vueId, setVueId] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [panneau, setPanneau] = useState<null | "repeter" | "vue" | "creneau" | "type">(null);
  /** Tâche choisie pour un placement à la main : la prochaine touche dans la grille la place. */
  const [tacheChoisie, setTacheChoisie] = useState<string | null>(null);
  const [propositions, setPropositions] = useState<{ tacheId: string; creneaux: Creneau[]; manque: number } | null>(null);
  /** Presse-papier interne à Grio : l'emploi du temps ne sort jamais de l'app. */
  const [pp, setPp] = useState<PressePapier | null>(null);
  const [collage, setCollage] = useState(false);
  /** Message après une action, avec « Annuler » (et « Répéter » après un collage). */
  const [retour, setRetour] = useState<{ texte: string; repeter?: string[] } | null>(null);
  const historique = useHistorique();
  const grille = useRef<HTMLDivElement>(null);

  /** Toute modification du Planning passe ici : un seul historique, une seule façon d'annuler. */
  const faire = (ch: Changement, texte = ch.libelle, repeter?: string[], paires?: Paire[]) => {
    if (historique.faire(ch)) {
      setRetour({ texte, ...(repeter ? { repeter } : {}) });
      setSuite(paires?.length ? paires : null);
    }
  };
  /** Dernier geste sur des créneaux de série : « Aussi les suivantes » reste possible tant que rien d'autre n'est fait (R4). */
  const [suite, setSuite] = useState<Paire[] | null>(null);
  const nbSuivantes = suite ? suite.reduce((s, p) => s + suivantesDeSerie(p.avant, etat.creneaux).length, 0) : 0;
  const suppression = !!suite && suite.every((p) => !p.apres);
  const etendre = () => {
    if (!suite || !nbSuivantes) return;
    let liste = etat.creneaux;
    const tous: Changement = changement(suppression ? "Supprimé (suivantes)" : "Changé (suivantes)", {});
    for (const p of suite) {
      const apres = p.apres ? liste.find((c) => c.id === p.apres!.id) ?? null : null;
      const ch = etendreAuxSuivantes(p.avant, apres, liste, nouvelId, decalageLocal);
      liste = appliquerChangement(liste, ch);
      tous.ajoutes.push(...ch.ajoutes); tous.retires.push(...ch.retires); tous.modifies.push(...ch.modifies);
    }
    const touches = tous.modifies.map((m) => m.apres);
    const cf = conflits(touches, liste.filter((c) => !touches.some((t) => t.id === c.id))).length;
    const n = suppression ? tous.retires.length : tous.modifies.length - suite.length;
    faire(tous, `${pluriel(n, "occurrence")} suivante${n > 1 ? "s" : ""} ${suppression ? "supprimée" : "modifiée"}${n > 1 ? "s" : ""}${cf ? ` · ${pluriel(cf, "chevauchement")}` : ""}`);
  };
  const annuler = () => { const ch = historique.annuler(); if (ch) { setSuite(null); setSelection(new Set()); setRetour({ texte: `Annulé : ${ch.libelle.toLowerCase()}` }); } };
  const retablir = () => { const ch = historique.retablir(); if (ch) setSuite(null); if (ch) setRetour({ texte: `Rétabli : ${ch.libelle.toLowerCase()}` }); };

  const jours = joursDeLaSemaine(lundi);
  const fournies = useMemo(() => vuesParDefaut(etat.espaces), [etat.espaces]);
  const toutesVues: Vue[] = [...fournies, ...etat.vues];
  // Filtre par espace (J48) : un cours, une activité (avec ses sous-activités) ou une sous-activité.
  const vueBrute = vueId?.startsWith("espace:")
    ? (() => { const e = etat.espaces.find((x) => `espace:${x.id}` === vueId); return e ? vueDEspace(e, etat.espaces) : null; })()
    : toutesVues.find((v) => v.id === vueId) ?? null;
  const vue = vueEtendue(vueBrute, etat.espaces);
  const espace = (id?: string) => etat.espaces.find((e) => e.id === id);

  const semaine = etat.creneaux.filter((c) => jours.includes(dateLocaleDe(c.debut)));
  // Agendas (J34) : seulement s'il y en a plusieurs ; masquer n'agit que sur le Planning.
  const agendas = useMemo(() => agendasDe(etat.creneaux, etat.abonnements ?? [], etat.agendas ?? []), [etat.creneaux, etat.abonnements, etat.agendas]);
  const multi = plusieursAgendas(agendas);
  const [masques, setMasques] = useState<Set<string>>(() => { try { return new Set(JSON.parse(localStorage.getItem("grio.agendasMasques") ?? "[]") as string[]); } catch { return new Set(); } });
  const basculerAgenda = (id: string) => setMasques((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); localStorage.setItem("grio.agendasMasques", JSON.stringify([...n])); return n; });
  const agendaDe = (c: Creneau) => agendas.find((a) => a.id === (c.sourceId || AGENDA_MANUEL));
  const visibles = filtrerParAgendas(filtrerParVue(semaine, vue), multi ? masques : new Set());
  const enVacances = etat.vacances.includes(lundi);

  // Mise à jour fonctionnelle : deux touches rapides (ou un lasso au stylet) ne s'écrasent pas.
  const basculer = (id: string) =>
    setSelection((avant) => {
      const s = new Set(avant);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  const changerSemaine = (n: number) => { setLundi(ajouterJours(lundi, 7 * n)); setSelection(new Set()); };
  /** Aller à une semaine : le mois suit, pour que les deux échelles restent d'accord. */
  const allerSemaine = (l: string) => { setLundi(l); setMois(moisDeSemaine(l)); setSelection(new Set()); };
  const joursMois = useMemo(() => new Set(joursDuMois(mois)), [mois]);
  /** Un mois plus tôt ou plus tard (4 ou 5 semaines selon le calendrier). */
  const changerMois = (n: number) => {
    if (enMois) { const m = moisDecale(mois, n); setMois(m); setLundi(lundiDe(`${m}-01`)); return; }
    const d = new Date(`${lundi}T12:00:00`); d.setMonth(d.getMonth() + n); allerSemaine(lundiDe(dateLocale(d)));
  };

  const selectionnes = etat.creneaux.filter((c) => selection.has(c.id));
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? (mot.endsWith("eau") ? "x" : "s") : ""}`;
  const sortSerie = (cs: Creneau[]) => cs.some((c) => c.serieId) ? " · cette fois seulement" : "";

  /** Déplacer la sélection de `jours` et `minutes` (flèches, boutons, sans glisser). */
  const decalerSelection = (jours: number, minutes: number) => {
    if (!selectionnes.length) return;
    const modifies = selectionnes.map((c) => {
      const m = heureMin(heureCourte(c.debut)) + minutes;
      const j = ajouterJours(dateLocaleDe(c.debut), jours + Math.floor(m / 1440));
      return { avant: c, apres: deplacer(c, j, minHeure(((m % 1440) + 1440) % 1440), decalageLocal) };
    });
    faire(changement(jours ? "Changé de jour" : "Décalé", { modifies }),
      `${pluriel(modifies.length, "créneau")} ${jours ? (jours > 0 ? "au jour suivant" : "au jour précédent") : `${minutes > 0 ? "+" : "−"}${Math.abs(minutes)} min`}${sortSerie(selectionnes)}`,
      undefined, modifies.filter((m) => m.avant.serieId).map((m) => ({ avant: m.avant, apres: m.apres })));
  };
  const supprimerSelection = () => {
    if (!selectionnes.length) return;
    faire(changement("Supprimé", { retires: selectionnes }), `${pluriel(selectionnes.length, "créneau")} supprimé${selectionnes.length > 1 ? "s" : ""}`,
      undefined, selectionnes.filter((c) => c.serieId).map((c) => ({ avant: c, apres: null })));
    setSelection(new Set());
  };
  const copierSelection = () => {
    const p = copier(selectionnes);
    if (!p) return;
    setPp(p); setCollage(true); setRetour(null);
  };
  const coller = (colles: Creneau[], ou: string) => {
    if (!colles.length || !pp) return;
    const serie = pp.creneaux.some((c) => c.serieId);
    faire(changement("Collé", { ajoutes: colles }),
      `${pluriel(colles.length, "créneau")} collé${colles.length > 1 ? "s" : ""} ${ou}${serie ? " en séance unique" : ""}`,
      serie ? colles.map((c) => c.id) : undefined);
    setSelection(new Set(colles.map((c) => c.id)));
  };
  const collerIciSemaine = () => pp && coller(collerSemaine(pp, lundi, nouvelId, decalageLocal), "sur cette semaine");
  const collerIciJour = (j: string) => pp && coller(collerJour(pp, j, nouvelId, decalageLocal), `à partir du ${jourAbrege(j)} ${jourCourt(j)}`);

  /** Lâcher d'un glisser : déplacer, ou changer la durée. */
  const deposer = (d: Depot) => {
    const c = etat.creneaux.find((x) => x.id === d.id);
    if (!c) return;
    const m = Math.max(0, d.minutes);
    if (d.mode === "deplacer") {
      const apres = deplacer(c, d.jour, minHeure(Math.min(m, 24 * 60 - 15)), decalageLocal);
      if (apres.debut === c.debut) return;
      faire(changement("Déplacé", { modifies: [{ avant: c, apres }] }), `« ${c.titre} » déplacé ${jourAbrege(d.jour)} ${heureCourte(apres.debut)}${sortSerie([c])}`,
        undefined, c.serieId ? [{ avant: c, apres }] : undefined);
    } else {
      const duree = m - heureMin(heureCourte(c.debut));
      const apres = redimensionner(c, duree, decalageLocal);
      if (apres.fin === c.fin) return;
      faire(changement("Durée changée", { modifies: [{ avant: c, apres }] }), `« ${c.titre} » : ${heureCourte(apres.debut)} – ${heureCourte(apres.fin)}${sortSerie([c])}`,
        undefined, c.serieId ? [{ avant: c, apres }] : undefined);
    }
  };
  const glisser = useGlisser(grille, DEBUT * 60, PX_HEURE, deposer);

  // Clavier : seulement quand on n'écrit pas dans un champ (Ctrl C / V y gardent leur sens).
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof Element && (t.closest("input, textarea, select, [contenteditable='true']") || (t as HTMLElement).isContentEditable)) return;
      if (panneau) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      let fait = true;
      if (e.altKey && !mod && k === "s" && nbSuivantes) etendre();
      else if (mod && k === "z" && !e.shiftKey) annuler();
      else if (mod && (k === "y" || (k === "z" && e.shiftKey))) retablir();
      else if (mod && k === "c" && selection.size) copierSelection();
      else if (mod && k === "v" && pp) collerIciSemaine();
      else if (!mod && (e.key === "Delete" || e.key === "Backspace") && selection.size) supprimerSelection();
      else if (!mod && selection.size && e.key === "ArrowLeft") decalerSelection(-1, 0);
      else if (!mod && selection.size && e.key === "ArrowRight") decalerSelection(1, 0);
      else if (!mod && selection.size && e.key === "ArrowUp") decalerSelection(0, -15);
      else if (!mod && selection.size && e.key === "ArrowDown") decalerSelection(0, 15);
      else if (!mod && !selection.size && e.key === "PageUp") { if (enMois) changerMois(-1); else changerSemaine(-1); }
      else if (!mod && !selection.size && e.key === "PageDown") { if (enMois) changerMois(1); else changerSemaine(1); }
      else if (!mod && selection.size === 1 && e.key === "Enter") setEdite(selectionnes[0] ?? null);
      else if (e.key === "Escape" && (collage || selection.size)) { setCollage(false); setSelection(new Set()); }
      else fait = false;
      if (fait) e.preventDefault();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  // Chevauchements de la semaine affichée : signalés, jamais bloquants ni rouges.
  const chevauches = chevauchementsSignales(visibles);

  const besoinAjuste = useBesoin();
  const besoin = (t: Parameters<typeof besoinAjuste>[0]) => besoinAjuste(t).minutes;
  const aPlanifier = etat.taches
    .filter((t) => !t.parentId && ouverte(t) && minutesPlanifiees(t.id, etat.creneaux) < besoin(t))
    .sort((a, b) => (a.echeance ?? "9999").localeCompare(b.echeance ?? "9999"));

  const proposer = (tacheId: string) => {
    const t = etat.taches.find((x) => x.id === tacheId);
    if (!t) return;
    const maintenant = new Date();
    const reste = besoin(t) - minutesPlanifiees(t.id, etat.creneaux);
    // Préférences de journée + jamais avant la fin estimée des tâches dont elle dépend.
    const prefs = etat.preferences ?? PREFERENCES_PAR_DEFAUT;
    const apres = pasAvant(etat.taches, etat.creneaux, t);
    const r = placerTache({ ...t, dureeEstimee: reste }, etat.creneaux, {
      maintenant: { date: dateLocale(maintenant), heure: heureCourte(maintenant.toISOString()) }, decalage: decalageLocal, nouvelId,
      journees: prefs.journees, ...(prefs.pause ? { pause: prefs.pause } : {}),
      ...(apres && Date.parse(apres) > maintenant.getTime() ? { pasAvant: { date: dateLocaleDe(apres), heure: heureCourte(apres) } } : {}),
    });
    setTacheChoisie(null);
    setPropositions({ tacheId, creneaux: r.propositions, manque: r.manque });
    const premiere = r.propositions[0];
    if (premiere) setLundi(lundiDe(dateLocaleDe(premiere.debut)));
  };

  useEffect(() => {
    const id = demandePlacement.id;
    demandePlacement.id = null;
    if (id) proposer(id);
    // Une seule fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Placement à la main : l'heure touchée, arrondie à la demi-heure. */
  const placerIci = (jour: string, y: number) => {
    const t = etat.taches.find((x) => x.id === tacheChoisie);
    if (!t) return;
    const debutMin = Math.round(((DEBUT + y / PX_HEURE) * 60) / 30) * 30;
    const duree = Math.min(90, Math.max(30, besoin(t) - minutesPlanifiees(t.id, etat.creneaux)));
    const finMin = Math.min(debutMin + duree, FIN * 60);
    const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    faire(changement("Tâche placée", { ajoutes: [{
      id: nouvelId(), titre: t.titre, type: "travail", sourceId: "manuel", tacheId: t.id,
      debut: isoLocal(jour, hh(debutMin)), fin: isoLocal(jour, hh(finMin)), ...(t.espaceId ? { espaceId: t.espaceId } : {}),
    }] }), `« ${t.titre} » placée ${jourAbrege(jour)} ${hh(debutMin)} – ${hh(finMin)}`);
    setTacheChoisie(null);
  };

  // Équilibre par espace, du plus grand au plus petit ; chaque part garde la couleur de son espace.
  const parts = [...equilibre(semaine)].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1])
    .map(([cle, m]) => ({ cle, minutes: m, espace: cle === "sans_espace" ? undefined : espace(cle) }));
  const total = parts.reduce((s, p) => s + p.minutes, 0);

  return (
    <div className="page large">
      <div className="entete">
        <h1>Planning</h1>
        <span className="sous-titre">{enMois
          ? <span className="nom-mois">{nomDuMois(mois)}</span>
          : <>Semaine du {jourCourt(lundi)}{lundi !== lundiCourant() && <> · {ecartSemaines(lundi)}</>}{enVacances ? " · vacances" : ""}
          {chevauches.size > 0 && <span className="chevauchements"> · {pluriel(chevauches.size, "créneau")} se chevauchent</span>}</>}</span>
        <div className="droite">
          <div className="segments petit echelle" role="radiogroup" aria-label="Échelle du Planning">
            <button type="button" role="radio" aria-checked={!enMois} onClick={() => setEchelle("semaine")}>Semaine</button>
            <button type="button" role="radio" aria-checked={enMois} onClick={() => { setMois(moisDeSemaine(lundi)); setEchelle("mois"); }}>Mois</button>
          </div>
          <span className="nav-temps" role="group" aria-label="Se déplacer dans le temps">
            {!enMois && <button className="btn icone discret" onClick={() => changerMois(-1)} aria-label="Mois précédent" data-tip="Mois précédent"><ChevronsLeft className="ico" /></button>}
            <button className="btn icone discret" onClick={() => enMois ? changerMois(-1) : changerSemaine(-1)} aria-label={enMois ? "Mois précédent" : "Semaine précédente"} data-tip={enMois ? "Mois précédent" : "Semaine précédente"} data-touches="Page préc."><ChevronLeft className="ico" /></button>
            <button className="btn discret" onClick={() => allerSemaine(lundiCourant())} disabled={enMois ? mois === moisDeSemaine(lundiCourant()) : lundi === lundiCourant()}>Aujourd'hui</button>
            <button className="btn icone discret" onClick={() => enMois ? changerMois(1) : changerSemaine(1)} aria-label={enMois ? "Mois suivant" : "Semaine suivante"} data-tip={enMois ? "Mois suivant" : "Semaine suivante"} data-touches="Page suiv."><ChevronRight className="ico" /></button>
            {!enMois && <button className="btn icone discret" onClick={() => changerMois(1)} aria-label="Mois suivant" data-tip="Mois suivant"><ChevronsRight className="ico" /></button>}
            <label className="aller-date" data-tip="Aller à une date"><CalendarSearch className="ico" /><input type="date" aria-label="Aller à une date" value={lundi}
              onChange={(e) => { if (e.target.value) allerSemaine(lundiDe(e.target.value)); }} /></label>
          </span>
          <button className="btn discret" onClick={() => ouvrirRevue(lundi)} title="Revue de cette semaine"><CalendarCheck className="ico" />Revue</button>
          <button className="btn" onClick={() => setPanneau("creneau")}><Plus className="ico" />Créneau</button>
          <button className="btn" onClick={() => setPanneau("type")}><LayoutTemplate className="ico" />Semaine type</button>
          <BoutonImport importe={(d) => { if (d) setLundi(lundiDe(d)); }} />
          {!enMois && <button className="btn" onClick={() => setSelection(new Set(visibles.map((c) => c.id)))} disabled={!visibles.length}>Toute la semaine</button>}
          {!enMois && <button className={`btn${selection.size ? " principal" : ""}`} disabled={!selection.size} onClick={() => setPanneau("repeter")}>
            Répéter{selection.size ? ` (${selection.size})` : ""}
          </button>}
        </div>
      </div>

      <SuiviAbonnements />

      <div className="puces" role="group" aria-label="Vues">
        <button className="puce" aria-pressed={vueId === null} onClick={() => setVueId(null)}>Tout</button>
        {fournies.map((v) => (
          <button key={v.id} className="puce" aria-pressed={vueId === v.id} onClick={() => setVueId(v.id)}>
            <Pastille espace={{ type: v.id === "cours" ? "matiere" : "activite", couleur: v.id === "cours" ? "blue" : "rose" }} />{v.nom}
          </button>
        ))}
        {etat.vues.length > 0 && <span className="separateur" />}
        {etat.vues.map((v) => (
          <button key={v.id} className="puce" aria-pressed={vueId === v.id} onClick={() => setVueId(v.id)}
            onContextMenu={(e) => { e.preventDefault(); if (confirm(`Supprimer la vue « ${v.nom} » ? Les créneaux ne sont pas touchés.`)) { envoyer({ type: "supprimer_vue", id: v.id }); if (vueId === v.id) setVueId(null); } }}>
            {v.nom}
          </button>
        ))}
        <button className="puce ajout" onClick={() => setPanneau("vue")}><Plus className="ico" style={{ width: 14, height: 14 }} />Vue</button>
        <label className={`puce filtre-espace${vueId?.startsWith("espace:") ? " actif" : ""}`}>
          <select aria-label="Afficher un seul cours ou une seule activité" value={vueId?.startsWith("espace:") ? vueId : ""}
            onChange={(e) => setVueId(e.target.value || null)}>
            <option value="">Un cours ou une activité…</option>
            <optgroup label="Cours">{etat.espaces.filter((e) => !e.archive && e.type === "matiere").map((e) => <option key={e.id} value={`espace:${e.id}`}>{e.nom}</option>)}</optgroup>
            <optgroup label="Activités">{etat.espaces.filter((e) => !e.archive && e.type !== "matiere" && !e.parentId).flatMap((e) => [
              <option key={e.id} value={`espace:${e.id}`}>{e.nom}</option>,
              ...etat.espaces.filter((s) => !s.archive && s.parentId === e.id).map((s) => <option key={s.id} value={`espace:${s.id}`}>{"\u00a0\u00a0› "}{s.nom}</option>),
            ])}</optgroup>
          </select>
        </label>
      </div>
      {multi && (
        <div className="puces agendas" role="group" aria-label="Agendas affichés">
          <span className="etiquette">Agendas</span>
          {agendas.filter((a) => a.nb > 0 || a.abonnement).map((a) => (
            <button key={a.id} className="puce" aria-pressed={!masques.has(a.id)} onClick={() => basculerAgenda(a.id)} title={masques.has(a.id) ? `Afficher ${a.nom}` : `Masquer ${a.nom} dans le Planning`}>
              <i className="point-agenda" style={{ "--a": couleurCss(a.couleur) } as CSSProperties} aria-hidden="true" />{a.nom}
            </button>
          ))}
        </div>
      )}

      {enMois && (
        <GrilleMois mois={mois} espaces={etat.espaces}
          creneaux={filtrerParAgendas(filtrerParVue(etat.creneaux.filter((c) => joursMois.has(dateLocaleDe(c.debut))), vue), multi ? masques : new Set())}
          ouvrirJour={(j) => { allerSemaine(lundiDe(j)); setEchelle("semaine"); }} />
      )}

      {!enMois && aPlanifier.length > 0 && (
        // Repliable (J48) : la journée entière doit tenir à l'écran sans défiler.
        <details className="a-planifier" aria-label="À planifier" open={!!tacheChoisie || !!propositions || undefined}>
          <summary className="etiquette">À planifier · {aPlanifier.length} tâche{aPlanifier.length > 1 ? "s" : ""} · touche une tâche puis une heure, ou laisse Grio proposer</summary>
          {aPlanifier.map((t) => (
            <div key={t.id}>
              <TacheLigne tache={t} choisie={tacheChoisie === t.id}
                onChoisir={() => { setPropositions(null); setTacheChoisie(tacheChoisie === t.id ? null : t.id); }}
                actions={<button className="btn" onClick={() => proposer(t.id)}>Placer pour moi</button>} />
              {tacheChoisie === t.id && <p className="proposition-info">Touche une heure dans la grille : Grio y place {enHeures(Math.min(90, besoin(t) - minutesPlanifiees(t.id, etat.creneaux)))}.</p>}
              {propositions?.tacheId === t.id && (
                <div className="proposition-info">
                  {propositions.creneaux.length
                    ? <>Proposé : {propositions.creneaux.map((c) => `${jourAbrege(dateLocaleDe(c.debut))} ${jourCourt(dateLocaleDe(c.debut))} ${heureCourte(c.debut)} – ${heureCourte(c.fin)}`).join(" ; ")}.</>
                    : <>Aucun temps libre avant l'échéance.</>}
                  {propositions.manque > 0 && <> Il manque {enHeures(propositions.manque)} : libère un créneau ou repousse l'échéance.</>}
                  <span className="actions" style={{ marginTop: "var(--sp-2)" }}>
                    {propositions.creneaux.length > 0 && <button className="btn principal" onClick={() => {
                      faire(changement("Séances ajoutées", { ajoutes: propositions.creneaux }),
                        `${pluriel(propositions.creneaux.length, "séance")} ajoutée${propositions.creneaux.length > 1 ? "s" : ""} au Planning`);
                      setPropositions(null);
                    }}>Valider</button>}
                    <button className="btn discret" onClick={() => setPropositions(null)}>Annuler</button>
                  </span>
                </div>
              )}
            </div>
          ))}
        </details>
      )}

      {enMois ? null : collage && pp ? (
        <div className="barre-edition collage" role="region" aria-label="Coller">
          <ClipboardPaste className="ico" />
          <span>{pluriel(pp.creneaux.length, "créneau")} copié{pp.creneaux.length > 1 ? "s" : ""} · <b>touche un jour</b> pour y coller</span>
          <span className="droite">
            <button className="btn coller-semaine" onClick={collerIciSemaine}>Coller sur cette semaine<span className="kbd">Ctrl V</span></button>
            <button className="btn icone discret" onClick={() => setCollage(false)} aria-label="Fermer le collage"><X className="ico" /></button>
          </span>
        </div>
      ) : selection.size > 0 && (
        <div className="barre-edition" role="toolbar" aria-label="Créneaux sélectionnés">
          <span className="compte">{pluriel(selection.size, "sélectionné")}</span>
          {selection.size === 1 && <button className="btn discret" onClick={() => setEdite(selectionnes[0] ?? null)} title="Entrée · ou double-clic sur le créneau"><Pencil className="ico" />Modifier</button>}
          <button className="btn discret" onClick={copierSelection} title="Ctrl C"><Copy className="ico" />Copier</button>
          <button className="btn icone discret" onClick={() => decalerSelection(-1, 0)} aria-label="Jour précédent" title="Flèche gauche"><ArrowLeft className="ico" /></button>
          <button className="btn icone discret" onClick={() => decalerSelection(1, 0)} aria-label="Jour suivant" title="Flèche droite"><ArrowRight className="ico" /></button>
          <button className="btn icone discret" onClick={() => decalerSelection(0, -15)} aria-label="15 minutes plus tôt" title="Flèche haut"><ArrowUp className="ico" /></button>
          <button className="btn icone discret" onClick={() => decalerSelection(0, 15)} aria-label="15 minutes plus tard" title="Flèche bas"><ArrowDown className="ico" /></button>
          <button className="btn discret" onClick={supprimerSelection} title="Suppr"><Trash2 className="ico" />Supprimer</button>
          {nbSuivantes > 0 && !suppression && <button className="btn discret" onClick={etendre} title="Alt S"><Repeat className="ico" />Aux suivantes ({nbSuivantes})</button>}
          <span className="droite"><button className="btn icone discret" onClick={() => setSelection(new Set())} aria-label="Tout désélectionner"><X className="ico" /></button></span>
        </div>
      )}

      {!enMois && <div className={`semaine${collage ? " en-collage" : ""}`} style={{ marginTop: "var(--sp-4)" }} ref={grille}>
        <span />
        {jours.map((j) => collage ? (
          <button key={j} className={`jour cible-collage${j === dateLocale() ? " aujourdhui" : ""}`} onClick={() => collerIciJour(j)} aria-label={`Coller à partir du ${jourAbrege(j)} ${jourCourt(j)}`}>
            {jourAbrege(j)}<b>{numeroDuJour(j)}</b>
          </button>
        ) : (
          <div key={j} className={`jour${j === dateLocale() ? " aujourdhui" : ""}`} aria-current={j === dateLocale() ? "date" : undefined}>{jourAbrege(j)}<b>{numeroDuJour(j)}</b>
            <ReperesDuJour jour={j} aller={aller} espacesVisibles={(id) => (!vue || vue.espaceIds.includes(id))} /></div>
        ))}
        <div className="heures" style={{ height: (FIN - DEBUT) * PX_HEURE }}>
          {Array.from({ length: (FIN - DEBUT) / 3 }, (_, i) => DEBUT + 3 + i * 3).filter((h) => h < FIN).map((h) => (
            <span key={h} style={{ top: (h - DEBUT) * PX_HEURE }}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        {jours.map((j) => (
          <div key={j} data-jour={j} className={`colonne${enVacances ? " vacances" : ""}${tacheChoisie ? " cible" : ""}${j === dateLocale() ? " aujourdhui" : ""}`} style={{ height: (FIN - DEBUT) * PX_HEURE }}
            onClick={(ev) => { if (tacheChoisie) placerIci(j, ev.clientY - ev.currentTarget.getBoundingClientRect().top); }}>
            {Array.from({ length: (FIN - DEBUT) / 3 - 1 }, (_, i) => <div key={i} className="trait" style={{ top: (3 + i * 3) * PX_HEURE }} />)}
            {j === dateLocale(maintenant) && <div className="ligne-maintenant" style={{ top: (maintenant.getHours() + maintenant.getMinutes() / 60 - DEBUT) * PX_HEURE }} aria-hidden="true" />}
            {(() => { const duJour = visibles.filter((c) => dateLocaleDe(c.debut) === j); const v = voies(duJour); return duJour.map((c) => {
              const e = espace(c.espaceId);
              const ag = multi ? agendaDe(c) : undefined;
              const { i, n } = v.get(c.id) ?? { i: 0, n: 1 };
              const voie = n > 1 ? { left: `calc(3px + (100% - 7px) * ${i / n})`, width: `calc((100% - 7px) / ${n} - 2px)`, right: "auto" } : {};
              const haut = Math.max(0, heureDecimale(c.debut) - DEBUT) * PX_HEURE;
              const hauteur = Math.max(18, (heureDecimale(c.fin) - Math.max(DEBUT, heureDecimale(c.debut))) * PX_HEURE - 2);
              return (
                <button key={c.id} {...glisser.proprietes(c.id, "deplacer", j)}
                  className={`creneau${e && estActivite(e) ? " activite" : ""}${ag && ag.id !== AGENDA_MANUEL ? " avec-agenda" : ""}${chevauches.has(c.id) ? " chevauche" : ""}${glisser.saisiId === c.id ? " saisi" : ""}`}
                  aria-pressed={selection.has(c.id)}
                  // La couleur du cours prime ; un événement non rangé prend celle de son agenda.
                  style={{ ...varCouleur(e?.couleur ?? ag?.couleur), ...(ag ? { "--a": couleurCss(ag.couleur) } : {}), top: haut + 1, height: hauteur, ...voie } as CSSProperties}
                  onClick={(ev) => { ev.stopPropagation(); if (!glisser.vientDeGlisser.current) basculer(c.id); }}
                  onDoubleClick={(ev) => { ev.stopPropagation(); setEdite(c); }}
                  onContextMenu={(ev) => { ev.preventDefault(); setSelection(new Set([c.id])); setEdite(c); }}
                  title={`${c.titre} · ${heureCourte(c.debut)} – ${heureCourte(c.fin)}${c.serieId ? ` · série, chaque ${jourLongSemaine(c.debut)}` : ""}${ag ? ` · agenda ${ag.nom}` : ""}${chevauches.has(c.id) ? " · chevauche un autre créneau" : ""}`}>
                  <b>{c.serieId && <Repeat className="ico serie" aria-label="Série" />}{c.titre}</b><span>{heureCourte(c.debut)} – {heureCourte(c.fin)}</span>
                  {selection.has(c.id) && <span className="poignee" aria-hidden="true" {...glisser.proprietes(c.id, "taille", j)} />}
                </button>
              );
            }); })()}
            {glisser.fantome?.jour === j && (() => {
              const f = glisser.fantome;
              const c = etat.creneaux.find((x) => x.id === f.id);
              if (!c) return null;
              const debutMin = f.mode === "deplacer" ? f.minutes : heureMin(heureCourte(c.debut));
              const duree = f.mode === "deplacer" ? dureeMurale(c) : Math.max(15, f.minutes - debutMin);
              return (
                <div className="creneau fantome" aria-hidden="true" style={{ ...varCouleur(espace(c.espaceId)?.couleur), top: (debutMin / 60 - DEBUT) * PX_HEURE + 1, height: (duree / 60) * PX_HEURE - 2 }}>
                  <b>{c.titre}</b><span>{minHeure(debutMin)} – {minHeure(debutMin + duree)}</span>
                </div>
              );
            })()}
            {propositions?.creneaux.filter((c) => dateLocaleDe(c.debut) === j).map((c) => (
              <div key={c.id} className="creneau proposition" style={{ ...varCouleur(espace(c.espaceId)?.couleur), top: (heureDecimale(c.debut) - DEBUT) * PX_HEURE + 1, height: (heureDecimale(c.fin) - heureDecimale(c.debut)) * PX_HEURE - 2 }}>
                <b>{c.titre}</b><span>proposé · {heureCourte(c.debut)} – {heureCourte(c.fin)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>}

      {retour && (
        <div className="retour-action" role="status" aria-live="polite">
          <span>{retour.texte}{retour.texte.endsWith(".") ? "" : "."}</span>
          {historique.peutAnnuler && <button className="btn discret" onClick={annuler} title="Ctrl Z · possible tant que tu restes sur le Planning">Annuler</button>}
          {nbSuivantes > 0 && <button className="btn discret fort" onClick={etendre} title="Alt S">{suppression ? "Supprimer aussi" : "Aussi"} les suivantes ({nbSuivantes})</button>}
          {retour.repeter && <button className="btn discret" onClick={() => { setSelection(new Set(retour.repeter)); setPanneau("repeter"); setRetour(null); }}>Répéter…</button>}
          <button className="btn icone discret" onClick={() => setRetour(null)} aria-label="Fermer"><X className="ico" /></button>
        </div>
      )}

      {!enMois && total > 0 && (
        <section className="bloc">
          <span className="etiquette">Équilibre de la semaine</span>
          <div className="equilibre">{parts.map((p) => <i key={p.cle} style={{ ...(p.espace ? varCouleur(p.espace.couleur) : ({ "--c": "var(--text-3)" } as CSSProperties)), width: `${(p.minutes / total) * 100}%` }} />)}</div>
          <div className="legende">{parts.map((p) => <span key={p.cle}><Pastille espace={p.espace} />{p.espace?.nom ?? "Sans espace"} {String(Math.round(p.minutes / 6) / 10).replace(".", ",")} h</span>)}</div>
        </section>
      )}

      {panneau === "type" && (
        <PanneauSemaineType lundi={lundi} visibles={visibles} selection={selectionnes} fermer={() => setPanneau(null)} faire={(ch, t) => faire(ch, t)} />
      )}
      {panneau === "repeter" && (
        <PanneauRepeter selection={selectionnes} fermer={() => setPanneau(null)} faire={faire}
          valide={() => { setSelection(new Set()); setPanneau(null); }} />
      )}
      {panneau === "vue" && <DialogueVue fermer={() => setPanneau(null)} creee={(id) => { setVueId(id); setPanneau(null); }} />}
      {panneau === "creneau" && <DialogueCreneau lundi={lundi} fermer={() => setPanneau(null)} faire={faire} />}
      {edite && <DialogueCreneau lundi={lundi} existant={edite} fermer={() => setEdite(null)} faire={faire}
        supprimer={() => { faire(changement("Supprimé", { retires: [edite] }), `« ${edite.titre} » supprimé${sortSerie([edite])}`, undefined, edite.serieId ? [{ avant: edite, apres: null }] : undefined); setSelection(new Set()); setEdite(null); }} />}
    </div>
  );
}

/* ---------- Répéter : mêmes règles que packages/core/src/planning.ts ---------- */

function PanneauRepeter({ selection, fermer, valide, faire }: { selection: Creneau[]; fermer: () => void; valide: () => void; faire: Faire }) {
  const { etat } = useEtat();
  const [intervalle, setIntervalle] = useState(1);
  const [repetitions, setRepetitions] = useState(8);

  const { origines, copies } = useMemo(
    () => repeterCreneaux(selection, { repetitions, intervalle, semainesExclues: etat.vacances, decalage: decalageLocal, nouvelId }),
    [selection, repetitions, intervalle, etat.vacances],
  );
  const trouves = conflits(copies, etat.creneaux);
  const lundiOrigine = lundiDe(dateLocaleDe(selection[0]?.debut ?? new Date().toISOString()));
  const semaines = Array.from({ length: repetitions }, (_, k) => ajouterJours(lundiOrigine, 7 * intervalle * (k + 1)));

  return (
    <aside className="panneau" aria-label="Répéter">
      <div className="entete">
        <div><h2>Répéter {selection.length} créneau{selection.length > 1 ? "x" : ""}</h2>
          <p className="sous-titre" style={{ fontSize: "var(--fs-13)" }}>{[...new Set(selection.map((c) => c.titre))].join(", ")}</p></div>
        <div className="droite"><button className="btn icone discret" onClick={fermer} aria-label="Fermer"><X className="ico" /></button></div>
      </div>
      <div className="champ"><span className="etiquette">Fréquence</span>
        <div className="choix">
          <button aria-pressed={intervalle === 1} onClick={() => setIntervalle(1)}>Chaque semaine</button>
          <button aria-pressed={intervalle === 2} onClick={() => setIntervalle(2)}>Une sur deux</button>
        </div></div>
      <div className="champ"><span className="etiquette">Combien de fois</span>
        <div className="choix">
          {[4, 8, 20].map((n) => <button key={n} aria-pressed={repetitions === n} onClick={() => setRepetitions(n)}>{n === 20 ? "Fin du semestre" : `${n} fois`}</button>)}
        </div></div>
      <div className="champ"><span className="etiquette">Aperçu{semaines.length > 12 ? " · 12 premières semaines" : ""}</span>
        <div className="apercu">
          {semaines.slice(0, 12).map((l) => {
            const saute = etat.vacances.includes(l);
            const cf = trouves.some((t) => lundiDe(dateLocaleDe(t.nouveau.debut)) === l);
            const n = copies.filter((c) => lundiDe(dateLocaleDe(c.debut)) === l).length;
            return <div key={l} className={`${saute ? "saute" : ""}${cf ? " conflit" : ""}`}><b>{jourCourt(l)}</b>{saute ? "vacances" : n}</div>;
          })}
        </div></div>
      <p className="t2" style={{ fontSize: "var(--fs-13)" }}>
        {trouves.length
          ? `${trouves.length} conflit${trouves.length > 1 ? "s" : ""} : ${trouves.slice(0, 2).map((t) => `${t.nouveau.titre} le ${jourCourt(dateLocaleDe(t.nouveau.debut))}`).join(" ; ")}${trouves.length > 2 ? "…" : ""}. Les deux seront gardés, tu choisiras ensuite.`
          : "Aucun conflit. Les vacances sont sautées."}
      </p>
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "var(--sp-2)" }}>
        <button className="btn principal" style={{ height: 38 }} disabled={!copies.length}
          onClick={() => {
            faire(changement("Répété", { ajoutes: copies, modifies: origines.map((o) => ({ avant: selection.find((c) => c.id === o.id)!, apres: o })) }),
              `${copies.length} créneaux ajoutés sur les semaines suivantes`);
            valide();
          }}>
          Répéter ({copies.length} créneaux)
        </button>
        <button className="btn discret" onClick={fermer}>Annuler</button>
      </div>
    </aside>
  );
}

/* ---------- Créer une vue : un nom et des espaces, rien d'autre ---------- */

function DialogueVue({ fermer, creee }: { fermer: () => void; creee: (id: string) => void }) {
  const { etat, envoyer } = useEtat();
  const [nom, setNom] = useState("");
  const [ids, setIds] = useState<Set<string>>(new Set());
  const ok = nom.trim() && ids.size > 0;
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label="Nouvelle vue"
        onSubmit={(e) => { e.preventDefault(); if (!ok) return; const id = nouvelId(); envoyer({ type: "creer_vue", vue: { id, nom: nom.trim(), espaceIds: [...ids] } }); creee(id); }}>
        <h2>Nouvelle vue</h2>
        <p className="t2" style={{ fontSize: "var(--fs-13)", marginTop: -8 }}>Un filtre du Planning. Tes créneaux restent rangés dans leurs espaces.</p>
        <label className="champ"><span className="etiquette">Nom</span><input autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Sport, Alternance" /></label>
        <div className="coches">
          {etat.espaces.filter((e) => !e.archive).map((e) => (
            <label key={e.id}>
              <input type="checkbox" checked={ids.has(e.id)} onChange={() => { const s = new Set(ids); if (s.has(e.id)) s.delete(e.id); else s.add(e.id); setIds(s); }} />
              <Pastille espace={e} />{e.nom}
            </label>
          ))}
        </div>
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal" disabled={!ok}>Créer la vue</button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Nouveau créneau ---------- */

function DialogueCreneau({ lundi, fermer, faire, existant, supprimer }: { lundi: string; fermer: () => void; faire: Faire; existant?: Creneau; supprimer?: () => void }) {
  const { etat } = useEtat();
  const actifs = etat.espaces.filter((e) => !e.archive);
  const [titre, setTitre] = useState(existant?.titre ?? "");
  const [espaceId, setEspaceId] = useState(existant ? existant.espaceId ?? "" : actifs[0]?.id ?? "");
  const [jour, setJour] = useState(existant ? dateLocaleDe(existant.debut) : dateLocale() >= lundi && dateLocale() <= ajouterJours(lundi, 6) ? dateLocale() : lundi);
  const [debut, setDebut] = useState(existant ? heureCourte(existant.debut) : "14:00");
  const [fin, setFin] = useState(existant ? heureCourte(existant.fin) : "15:00");
  const ok = titre.trim() && fin > debut && !!jour;
  const nom = existant ? "Modifier le créneau" : "Nouveau créneau";
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label={nom}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          const esp = actifs.find((x) => x.id === espaceId);
          if (existant) {
            const { espaceId: _ancien, ...reste } = existant;
            const apres: Creneau = { ...reste, titre: titre.trim(), debut: isoLocal(jour, debut), fin: isoLocal(jour, fin), ...(esp ? { espaceId: esp.id } : {}) };
            if (JSON.stringify(apres) !== JSON.stringify(existant))
              faire(changement("Créneau modifié", { modifies: [{ avant: existant, apres }] }), `« ${apres.titre} » modifié${existant.serieId ? " · cette fois seulement" : ""}`);
          } else {
            faire(changement("Créneau ajouté", { ajoutes: [{
              id: nouvelId(), titre: titre.trim(), debut: isoLocal(jour, debut), fin: isoLocal(jour, fin),
              type: esp && estActivite(esp) ? "activite" : "cours", sourceId: "manuel", ...(esp ? { espaceId: esp.id } : {}),
            }] }), `« ${titre.trim()} » ajouté ${jourAbrege(jour)} ${debut}`);
          }
          fermer();
        }}>
        <h2>{nom}</h2>
        <label className="champ"><span className="etiquette">Titre</span><input autoFocus value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. Révision réseaux" /></label>
        <label className="champ"><span className="etiquette">Cours ou activité</span>
          <select value={espaceId} onChange={(e) => setEspaceId(e.target.value)}>
            {existant && <option value="">Sans espace</option>}
            {actifs.map((e) => <option key={e.id} value={e.id}>{e.parentId ? `› ${e.nom}` : e.nom}</option>)}
          </select></label>
        <label className="champ"><span className="etiquette">Jour</span><input type="date" value={jour} onChange={(e) => setJour(e.target.value)} /></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--sp-3)" }}>
          <label className="champ"><span className="etiquette">Début</span><input type="time" step={900} value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
          <label className="champ"><span className="etiquette">Fin</span><input type="time" step={900} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        </div>
        {existant?.serieId && <p className="t3" style={{ fontSize: "var(--fs-12)", margin: 0 }}>Créneau d'une série : seule cette séance change. « Aussi les suivantes » reste proposé après.</p>}
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          {supprimer && <button type="button" className="btn discret" style={{ marginRight: "auto" }} onClick={supprimer}><Trash2 className="ico" />Supprimer</button>}
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal" disabled={!ok}>{existant ? "Enregistrer" : "Ajouter"}</button>
        </div>
      </form>
    </div>
  );
}
