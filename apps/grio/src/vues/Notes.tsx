/**
 * Toutes les notes (J7, N6 + N7) : un intercalaire du Classeur.
 * - Liste : recherche instantanée sans accents, filtre par cours, groupes par date.
 * - Carte : les notes reliées et leurs liens, avec la même information en liste (accessibilité).
 */
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { disposer, fusionnerRecherche, titreDeNote, type Graphe } from "@grio/core";
import { InviteSens, useEtatSens, useRechercheSens } from "../sens/sens";
import { useEtat } from "../etat/magasin";
import { useIndex } from "../etat/index";
import type { NoteBrouillon } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import type { Aller } from "../navigation";
import { Lexique } from "./Lexique";

const JOUR = 86_400_000;

function groupe(iso: string, maintenant: number): string {
  const d = new Date(iso);
  const minuit = new Date(maintenant); minuit.setHours(0, 0, 0, 0);
  if (d.getTime() >= minuit.getTime()) return "Aujourd'hui";
  if (d.getTime() >= minuit.getTime() - 6 * JOUR) return "Cette semaine";
  return "Plus tôt";
}

/** Extrait avec le mot cherché mis en évidence. */
function Extrait({ texte, debut, longueur }: { texte: string; debut: number; longueur: number }) {
  if (debut < 0) return <>{texte}</>;
  return <>{texte.slice(0, debut)}<mark>{texte.slice(debut, debut + longueur)}</mark>{texte.slice(debut + longueur)}</>;
}

export function Notes({ aller }: { aller: Aller }) {
  const { etat } = useEtat();
  const index = useIndex();
  const [q, setQ] = useState("");
  const [filtre, setFiltre] = useState<string | null>(null);
  const [mode, setMode] = useState<"liste" | "carte" | "lexique">("liste");

  const pleines = etat.notes.filter((n) => n.titre.trim() || n.texte.trim());
  const garder = (n: NoteBrouillon) => filtre === null || (filtre === "a_ranger" ? !n.espaceId : n.espaceId === filtre);
  const parId = new Map(pleines.map((n) => [n.id, n]));
  const espacesUtilises = etat.espaces.filter((e) => pleines.some((n) => n.espaceId === e.id));
  const aRanger = pleines.some((n) => !n.espaceId);

  const filtres = (
    <div className="puces" role="group" aria-label="Filtrer par cours">
      <button className="puce" aria-pressed={filtre === null} onClick={() => setFiltre(null)}>Toutes · {pleines.length}</button>
      {espacesUtilises.map((e) => (
        <button key={e.id} className="puce" aria-pressed={filtre === e.id} onClick={() => setFiltre(filtre === e.id ? null : e.id)}><Pastille espace={e} />{e.nom}</button>
      ))}
      {aRanger && <button className="puce" aria-pressed={filtre === "a_ranger"} onClick={() => setFiltre(filtre === "a_ranger" ? null : "a_ranger")}>À ranger</button>}
    </div>
  );

  return (
    <>
      <div className="barre-notes">
        <label className="recherche grande"><Search className="ico" />
          <input value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value && mode === "carte") setMode("liste"); }} placeholder="Chercher dans toutes les notes" aria-label="Chercher dans toutes les notes" type="search" />
          <span className="kbd">Ctrl K</span>
        </label>
        <div className="segments petit" role="group" aria-label="Affichage">
          <button aria-pressed={mode === "liste"} onClick={() => setMode("liste")}>Liste</button>
          <button aria-pressed={mode === "carte"} onClick={() => setMode("carte")}>Carte des liens</button>
          <button aria-pressed={mode === "lexique"} onClick={() => setMode("lexique")}>Lexique</button>
        </div>
      </div>
      {filtres}
      {mode === "lexique" ? <Lexique q={q} garder={garder} aller={aller} /> : mode === "liste" ? <Liste q={q} garder={garder} parId={parId} aller={aller} index={index} /> : <Carte garder={garder} parId={parId} aller={aller} graphe={index.graphe()} />}
    </>
  );
}

function Liste({ q, garder, parId, aller, index }: {
  q: string; garder: (n: NoteBrouillon) => boolean; parId: Map<string, NoteBrouillon>; aller: Aller; index: ReturnType<typeof useIndex>;
}) {
  const { etat } = useEtat();
  const maintenant = Date.now();
  const { etat: sens } = useEtatSens();
  const filtrees = [...parId.values()].filter(garder);
  const cleCandidates = filtrees.map((n) => `${n.id}:${n.modifieLe}`).join("|");
  // Clé stable : la recherche par le sens ne se relance que si les notes changent vraiment.
  const candidates = useMemo(() => filtrees, [cleCandidates]);
  const parSens = useRechercheSens(q, candidates, !!sens?.installe);
  const parMots = q.trim() ? index.chercher(q, 200).filter((r) => { const n = parId.get(r.id); return n && garder(n); }) : null;
  // Mots et sens fusionnés : un résultat trouvé seulement par le sens le dit, avec son passage.
  const recherche = parMots && (parSens.length
    ? fusionnerRecherche(parMots.map((r) => r.id), parSens.map((s) => s.noteId)).map(({ id, seulementSens }) => ({
      id, mots: parMots.find((r) => r.id === id), sens: seulementSens ? parSens.find((s) => s.noteId === id) : undefined,
    }))
    : parMots.map((r) => ({ id: r.id, mots: r, sens: undefined })));
  const notes = recherche
    ? recherche.map((x) => ({ n: parId.get(x.id)!, r: x.mots, s: x.sens }))
    : [...candidates].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)).map((n) => ({ n, r: undefined, s: undefined }));

  if (!parId.size) return <p className="vide">Aucune note pour l'instant. « Nouvelle note » (Ctrl N) en crée une.</p>;
  const invite = recherche && notes.length < 3 && sens && !sens.installe && !sens.telechargement
    ? <InviteSens ouvrirReglages={() => window.dispatchEvent(new Event("grio:reglages"))} /> : null;
  if (!notes.length) return <><p className="vide">{recherche ? `Aucune note ne contient « ${q.trim()} ».` : "Aucune note dans ce filtre."}</p>{invite}</>;

  let dernier = "";
  return (
    <div className="lignes liste-notes" role="list">
      {recherche && <p className="t3 compte-resultats">{notes.length} note{notes.length > 1 ? "s" : ""}, {parSens.length ? "par les mots puis par le sens" : "les titres d'abord"}</p>}
      {notes.map(({ n, r, s }) => {
        const e = etat.espaces.find((x) => x.id === n.espaceId);
        const g = recherche ? "" : groupe(n.modifieLe, maintenant);
        const entete = g && g !== dernier ? (dernier = g) : null;
        const passage = s ? s.passage.replace(`${titreDeNote(n)}. `, "") : "";
        const apercu = r ? null : s ? `${passage.slice(0, 160)}${passage.length > 160 ? "…" : ""}` : n.texte.replace(/\[\[[^\]|]*\|?([^\]]*)\]\]/g, "$1").replace(/[#>*`_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
        return (
          <div key={n.id} role="listitem">
            {entete && <span className="etiquette groupe-date">{entete}</span>}
            <button className="ligne note-liste" onClick={() => aller({ nom: "note", id: n.id })}>
              <span className="haut"><span className="titre">{titreDeNote(n)}</span>
                <span className="fin"><Pastille espace={e} />{e?.nom ?? "À ranger"} · {new Date(n.modifieLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></span>
              <span className="extrait">{r ? <Extrait texte={r.extrait} debut={r.debut} longueur={r.longueur} /> : apercu}</span>
              {s && <span className="t3 proche-sens">Proche par le sens</span>}
            </button>
          </div>
        );
      })}
      {invite}
    </div>
  );
}

function Carte({ garder, parId, aller, graphe }: { garder: (n: NoteBrouillon) => boolean; parId: Map<string, NoteBrouillon>; aller: Aller; graphe: Graphe }) {
  const { etat } = useEtat();
  const [choisi, setChoisi] = useState<string | null>(null);
  // Filtre : on garde les liens dont au moins une extrémité est dans le filtre.
  const aretes = graphe.aretes.filter(([a, b]) => { const na = parId.get(a), nb = parId.get(b); return na && nb && (garder(na) || garder(nb)); });
  const g: Graphe = { noeuds: graphe.noeuds.filter((id) => aretes.some(([a, b]) => a === id || b === id)), aretes };
  // La disposition ne se recalcule que si les liens affichés changent (pas à chaque toucher).
  const cle = g.noeuds.join(",") + "|" + aretes.map((x) => x.join(">")).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pos = useMemo(() => disposer(g), [cle]);

  if (!g.noeuds.length) {
    return (
      <div className="carte-vide">
        <p><b>Aucune note reliée pour l'instant.</b></p>
        <p className="t2">Dans une note, sélectionne un mot puis « Lier » (ou tape [[) : la carte montrera comment tes notes se répondent.</p>
      </div>
    );
  }

  const L = 1000, H = 560;
  const voisins = new Set(choisi ? g.aretes.flatMap(([a, b]) => (a === choisi ? [b] : b === choisi ? [a] : [])) : []);
  const etatNoeud = (id: string) => !choisi ? "" : id === choisi ? " choisi" : voisins.has(id) ? " voisin" : " estompe";
  const note = choisi ? parId.get(choisi) : undefined;
  const espaceDe = (id: string) => etat.espaces.find((e) => e.id === parId.get(id)?.espaceId);

  return (
    <div className="carte-liens">
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Carte de ${g.noeuds.length} notes reliées par ${g.aretes.length} liens. La même information est listée dessous.`}
        onClick={() => setChoisi(null)}>
        {g.aretes.map(([a, b]) => {
          const p = pos.get(a)!, r = pos.get(b)!;
          const actif = choisi && (a === choisi || b === choisi);
          return <line key={`${a}-${b}`} x1={p.x * L} y1={p.y * H} x2={r.x * L} y2={r.y * H} className={`arete${actif ? " active" : choisi ? " estompe" : ""}`} />;
        })}
        {g.noeuds.map((id) => {
          const p = pos.get(id)!;
          const n = parId.get(id);
          if (!n) return null;
          const titre = titreDeNote(n);
          const degre = g.aretes.filter(([a, b]) => a === id || b === id).length;
          return (
            <g key={id} className={`noeud${etatNoeud(id)}`} style={varCouleur(espaceDe(id)?.couleur)} transform={`translate(${p.x * L} ${p.y * H})`}
              tabIndex={0} role="button" aria-label={`${titre}, ${degre} lien${degre > 1 ? "s" : ""}`}
              onClick={(e) => { e.stopPropagation(); setChoisi(choisi === id ? null : id); }}
              onDoubleClick={() => aller({ nom: "note", id })}
              onKeyDown={(e) => { if (e.key === "Enter") aller({ nom: "note", id }); if (e.key === " ") { e.preventDefault(); setChoisi(id); } }}>
              <circle r={7 + Math.min(6, degre * 1.5)} />
              <text y={-14 - Math.min(6, degre * 1.5)}>{titre.length > 22 ? `${titre.slice(0, 21)}…` : titre}</text>
            </g>
          );
        })}
      </svg>
      {note && (
        <div className="apercu-noeud">
          <span><Pastille espace={espaceDe(note.id)} /><b>{titreDeNote(note)}</b> · relié à {voisins.size} note{voisins.size > 1 ? "s" : ""}</span>
          <button className="btn principal" onClick={() => aller({ nom: "note", id: note.id })}>Ouvrir</button>
        </div>
      )}
      <details className="liens-en-liste">
        <summary>Les {g.aretes.length} liens en liste</summary>
        <ul>
          {g.aretes.map(([a, b]) => (
            <li key={`${a}-${b}`}>
              <button className="lien-note" onClick={() => aller({ nom: "note", id: a })}>{titreDeNote(parId.get(a)!)}</button>
              <span aria-hidden="true"> → </span><span className="sr">renvoie vers</span>
              <button className="lien-note" onClick={() => aller({ nom: "note", id: b })}>{titreDeNote(parId.get(b)!)}</button>
            </li>
          ))}
        </ul>
      </details>
      <p className="t3 aide-carte">Toucher une note la met en évidence avec ses voisines ; double toucher (ou Entrée) l'ouvre.</p>
    </div>
  );
}
