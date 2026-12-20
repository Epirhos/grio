/**
 * Bloc graphique d'une note (J46, ADR 0043) : barres, courbe, camembert, nuage de points.
 * SVG dessiné ici (aucune librairie), couleurs = tokens --serie-1..5 (ordre fixe, validé clair et sombre).
 * Source : données écrites dans le bloc, ou le tableau juste au-dessus (suivi en direct).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as PmNode } from "@tiptap/pm/model";
import { ChartColumn, ChartLine, ChartPie, ChartScatter, Pencil, Trash } from "lucide-react";
import {
  NOMS_GRAPHIQUE, TYPES_GRAPHIQUE, donneesDeTableau, donneesEcrites, ecrireGraphique, formaterNombre, graduations, lireGraphique, texteAlternatif,
  type Donnees, type SpecGraphique, type TypeGraphique,
} from "@grio/core";

export const LANGUE_GRAPHIQUE = "grio-graphique";
const ICONES: Record<TypeGraphique, typeof ChartColumn> = { barres: ChartColumn, courbe: ChartLine, camembert: ChartPie, nuage: ChartScatter };
const couleur = (i: number) => `var(--serie-${(i % 5) + 1})`;

/** Grille de texte d'un nœud tableau ProseMirror. */
export function grilleDe(table: PmNode): string[][] {
  const g: string[][] = [];
  table.forEach((ligne) => { const l: string[] = []; ligne.forEach((c) => l.push(c.textContent)); g.push(l); });
  return g;
}

export function VueGraphique({ node, editor, getPos, selected }: NodeViewProps) {
  const spec = useMemo(() => lireGraphique(node.textContent), [node.textContent]);
  const [edition, setEdition] = useState(!node.textContent.trim());
  const [version, setVersion] = useState(0);
  // Source « tableau » : on suit les modifications du document (le tableau change, le graphique suit).
  useEffect(() => {
    if (spec.source !== "tableau") return;
    const maj = () => setVersion((v) => v + 1);
    editor.on("update", maj);
    return () => { editor.off("update", maj); };
  }, [editor, spec.source]);

  const tableau = useMemo(() => {
    if (spec.source !== "tableau") return null;
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos === undefined) return null;
    let dernier: PmNode | null = null;
    editor.state.doc.nodesBetween(0, pos, (n) => { if (n.type.name === "table") { dernier = n; return false; } return true; });
    return dernier as PmNode | null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.source, version, editor, getPos]);

  const donnees: Donnees = useMemo(() => (spec.source === "tableau" ? (tableau ? donneesDeTableau(grilleDe(tableau), spec.type) : { etiquettes: [], series: [] }) : donneesEcrites(spec)), [spec, tableau]);
  const alt = texteAlternatif(spec.type, spec.titre, donnees);

  const ecrire = (s: SpecGraphique) => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos === undefined) return;
    const n = editor.state.doc.nodeAt(pos);
    if (!n) return;
    const texte = ecrireGraphique(s);
    editor.view.dispatch(closeHistory(editor.state.tr.replaceWith(pos + 1, pos + n.nodeSize - 1, texte ? editor.schema.text(texte) : [])));
  };
  const supprimer = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos !== undefined) editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run();
  };
  const vide = spec.type === "nuage" ? !donnees.points?.length : !donnees.etiquettes.length;

  return (
    <NodeViewWrapper className={`bloc-graphique${selected ? " choisi" : ""}`} data-drag-handle={false}>
      <figure aria-label={alt}>
        <div className="entete-graphique">
          {spec.titre && <figcaption>{spec.titre}</figcaption>}
          <span className="actions-graphique">
            <button className="outil" aria-label="Modifier le graphique" data-tip="Modifier" aria-pressed={edition} onClick={() => setEdition(!edition)}><Pencil className="ico" /></button>
            <button className="outil" aria-label="Supprimer le graphique" data-tip="Supprimer" onClick={supprimer}><Trash className="ico" /></button>
          </span>
        </div>
        {vide
          ? <p className="t3 graphique-vide">{spec.source === "tableau" ? (tableau ? "Le tableau au-dessus n'a pas encore de nombres." : "Aucun tableau au-dessus de ce graphique.") : "Écris des données : « Maths: 14 », une par ligne."}</p>
          : <Dessin type={spec.type} d={donnees} />}
        {donnees.tronque && <p className="t3 note-graphique">Seules les 5 premières séries et les 60 premières lignes sont dessinées.</p>}
        {!vide && <TableauDonnees type={spec.type} d={donnees} />}
      </figure>
      {edition && <Edition spec={spec} ecrire={ecrire} fermer={() => setEdition(false)} />}
    </NodeViewWrapper>
  );
}

function Edition({ spec, ecrire, fermer }: { spec: SpecGraphique; ecrire: (s: SpecGraphique) => void; fermer: () => void }) {
  const [titre, setTitre] = useState(spec.titre);
  const [lignes, setLignes] = useState([...(spec.nomsSeries.length ? [`séries: ${spec.nomsSeries.join("; ")}`] : []), ...spec.lignes].join("\n"));
  const appliquer = (m: Partial<SpecGraphique>) => ecrire({ ...spec, titre, ...m });
  return (
    <div className="edition-graphique">
      <div className="choix-type" role="radiogroup" aria-label="Type de graphique">
        {TYPES_GRAPHIQUE.map((t) => { const I = ICONES[t]; return (
          <button key={t} role="radio" aria-checked={spec.type === t} className="outil avec-libelle" onClick={() => appliquer({ type: t })}><I className="ico" /><span>{NOMS_GRAPHIQUE[t]}</span></button>
        ); })}
      </div>
      <label className="champ-graphique"><span>Titre</span>
        <input value={titre} maxLength={120} onChange={(e) => setTitre(e.target.value)} onBlur={() => appliquer({})} placeholder="Facultatif" />
      </label>
      <div className="choix-source" role="radiogroup" aria-label="Données">
        <button role="radio" aria-checked={spec.source === "tableau"} className="puce" onClick={() => appliquer({ source: "tableau" })}>Tableau au-dessus</button>
        <button role="radio" aria-checked={spec.source === "ecrit"} className="puce" onClick={() => appliquer({ source: "ecrit" })}>Données écrites</button>
      </div>
      {spec.source === "ecrit" && (
        <label className="champ-graphique"><span>{spec.type === "nuage" ? "Une ligne par point : x; y" : "Une ligne par valeur : « Lundi: 2 » ; plusieurs séries : « Lundi: 2; 3 »"}</span>
          <textarea rows={5} value={lignes} onChange={(e) => setLignes(e.target.value)}
            onBlur={() => { const s = lireGraphique(`type: ${spec.type}\n${lignes}`); appliquer({ lignes: s.lignes, nomsSeries: s.nomsSeries }); }} />
        </label>
      )}
      <button className="btn discret" onClick={fermer}>Terminé</button>
    </div>
  );
}

const H = 280, M = { g: 44, d: 16, h: 16, b: 40 };

/** Largeur réelle du conteneur : on dessine à l'échelle 1, les libellés gardent leur taille (12 px). */
function useLargeur() {
  const ref = useRef<HTMLDivElement>(null);
  const [l, setL] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e?.contentRect.width ?? 0); if (w > 0) setL(Math.max(280, w)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, l] as const;
}

function Dessin({ type, d }: { type: TypeGraphique; d: Donnees }) {
  if (type === "camembert") return <Camembert d={d} />;
  if (type === "nuage") return <Nuage d={d} />;
  return <Axes type={type} d={d} />;
}

function Axes({ type, d }: { type: TypeGraphique; d: Donnees }) {
  const [survol, setSurvol] = useState<number | null>(null);
  const [ref, L] = useLargeur();
  const toutes = d.series.flatMap((s) => s.valeurs).filter((v): v is number => v !== null);
  const ticks = graduations(Math.min(0, ...toutes), Math.max(0, ...toutes));
  const ymin = ticks[0]!, ymax = ticks[ticks.length - 1]!;
  const y = (v: number) => M.h + (H - M.h - M.b) * (1 - (v - ymin) / (ymax - ymin || 1));
  const n = d.etiquettes.length, larg = (L - M.g - M.d) / Math.max(1, n);
  const x = (i: number) => M.g + larg * (i + 0.5);
  const pasEtiquette = Math.ceil(n / Math.max(1, Math.floor((L - M.g - M.d) / 70)));
  const legende = d.series.length > 1;
  return (
    <div className="dessin-graphique" ref={ref} onMouseLeave={() => setSurvol(null)}>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-hidden="true"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * L; const i = Math.floor((px - M.g) / larg); setSurvol(i >= 0 && i < n ? i : null); }}>
        {ticks.map((t) => <g key={t} className="grille-graphique"><line x1={M.g} x2={L - M.d} y1={y(t)} y2={y(t)} /><text x={M.g - 8} y={y(t)} dy="0.32em" textAnchor="end">{formaterNombre(t)}</text></g>)}
        <line className="base-graphique" x1={M.g} x2={L - M.d} y1={y(0)} y2={y(0)} />
        {d.etiquettes.map((e, i) => i % pasEtiquette === 0 && <text key={i} className="etiquette-x" x={x(i)} y={H - M.b + 18} textAnchor="middle">{e.length > 12 ? `${e.slice(0, 11)}…` : e}</text>)}
        {survol !== null && <rect className="survol-graphique" x={M.g + larg * survol} y={M.h} width={larg} height={H - M.h - M.b} />}
        {type === "barres" && d.series.map((s, k) => {
          const groupe = Math.min(larg * 0.72, 36 * d.series.length + 2 * (d.series.length - 1));
          const lb = (groupe - 2 * (d.series.length - 1)) / d.series.length;
          return s.valeurs.map((v, i) => {
            if (v === null) return null;
            const x0 = x(i) - groupe / 2 + k * (lb + 2), y0 = y(0), y1 = y(v), h = Math.abs(y1 - y0), r = Math.min(4, lb / 2, h);
            // Extrémité arrondie (4 px) côté valeur, base droite ancrée sur zéro.
            const haut = v >= 0;
            const dPath = haut
              ? `M${x0},${y0}V${y1 + r}Q${x0},${y1} ${x0 + r},${y1}H${x0 + lb - r}Q${x0 + lb},${y1} ${x0 + lb},${y1 + r}V${y0}Z`
              : `M${x0},${y0}V${y1 - r}Q${x0},${y1} ${x0 + r},${y1}H${x0 + lb - r}Q${x0 + lb},${y1} ${x0 + lb},${y1 - r}V${y0}Z`;
            return <path key={`${k}-${i}`} d={dPath} style={{ fill: couleur(k) }} className={survol !== null && survol !== i ? "estompe" : undefined} />;
          });
        })}
        {type === "courbe" && d.series.map((s, k) => {
          const pts = s.valeurs.map((v, i) => (v === null ? null : [x(i), y(v)] as const));
          const chemin = pts.reduce((acc, p, i) => (p ? `${acc}${acc && pts[i - 1] ? "L" : "M"}${p[0]},${p[1]}` : acc), "");
          return (
            <g key={k}>
              <path d={chemin} className="ligne-graphique" style={{ stroke: couleur(k) }} />
              {pts.map((p, i) => p && (n <= 24 || survol === i) && <circle key={i} cx={p[0]} cy={p[1]} r={4} className="point-graphique" style={{ fill: couleur(k) }} />)}
            </g>
          );
        })}
        {type === "courbe" && survol !== null && <line className="reticule" x1={x(survol)} x2={x(survol)} y1={M.h} y2={H - M.b} />}
      </svg>
      {survol !== null && (
        <div className="bulle-graphique" style={{ left: `${(x(survol) / L) * 100}%` }} role="status">
          <b>{d.etiquettes[survol]}</b>
          {d.series.map((s, k) => <span key={k}><i style={{ background: couleur(k) }} />{legende ? `${s.nom} : ` : ""}{s.valeurs[survol] === null ? "—" : formaterNombre(s.valeurs[survol]!)}</span>)}
        </div>
      )}
      {legende && <Legende noms={d.series.map((s) => s.nom)} />}
    </div>
  );
}

function Legende({ noms }: { noms: string[] }) {
  return <ul className="legende-graphique">{noms.map((n, i) => <li key={i}><i style={{ background: couleur(i) }} />{n}</li>)}</ul>;
}

function Camembert({ d }: { d: Donnees }) {
  const s = d.series[0];
  const [survol, setSurvol] = useState<number | null>(null);
  if (!s) return null;
  // 5 parts au plus (couleurs validées) : le reste est regroupé dans « Autres ».
  const items = d.etiquettes.map((e, i) => ({ e, v: Math.max(0, s.valeurs[i] ?? 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const parts = items.length > 5 ? [...items.slice(0, 4), { e: "Autres", v: items.slice(4).reduce((t, x) => t + x.v, 0) }] : items;
  const total = parts.reduce((t, x) => t + x.v, 0) || 1;
  const R = 110, r = 64, cx = 130, cy = 130;
  let angle = -Math.PI / 2;
  const arcs = parts.map((p, i) => {
    const a0 = angle, a1 = angle + (p.v / total) * Math.PI * 2;
    angle = a1;
    const grand = a1 - a0 > Math.PI ? 1 : 0;
    const P = (a: number, rr: number) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    const dPath = parts.length === 1
      ? `M${cx - R},${cy}A${R},${R} 0 1 1 ${cx + R},${cy}A${R},${R} 0 1 1 ${cx - R},${cy}M${cx - r},${cy}A${r},${r} 0 1 0 ${cx + r},${cy}A${r},${r} 0 1 0 ${cx - r},${cy}Z`
      : `M${P(a0, R)}A${R},${R} 0 ${grand} 1 ${P(a1, R)}L${P(a1, r)}A${r},${r} 0 ${grand} 0 ${P(a0, r)}Z`;
    return <path key={i} d={dPath} style={{ fill: couleur(i) }} className={`part-graphique${survol !== null && survol !== i ? " estompe" : ""}`}
      onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(null)}><title>{`${p.e} : ${formaterNombre(p.v)} (${Math.round((p.v / total) * 100)} %)`}</title></path>;
  });
  const choisi = survol !== null ? parts[survol] : null;
  return (
    <div className="dessin-graphique camembert">
      <svg viewBox="0 0 260 260" role="img" aria-hidden="true">
        {arcs}
        <text x={cx} y={cy - 4} textAnchor="middle" className="centre-graphique">{choisi ? `${Math.round((choisi.v / total) * 100)} %` : formaterNombre(total)}</text>
        <text x={cx} y={cy + 16} textAnchor="middle" className="sous-centre-graphique">{choisi ? choisi.e : "au total"}</text>
      </svg>
      <ul className="legende-graphique verticale">
        {parts.map((p, i) => <li key={i} onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(null)}><i style={{ background: couleur(i) }} />{p.e}<span className="t3">{Math.round((p.v / total) * 100)} %</span></li>)}
      </ul>
    </div>
  );
}

function Nuage({ d }: { d: Donnees }) {
  const [ref, L] = useLargeur();
  const pts = d.points ?? [];
  const [survol, setSurvol] = useState<number | null>(null);
  const tx = graduations(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)));
  const ty = graduations(Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)));
  const X = (v: number) => M.g + (L - M.g - M.d) * ((v - tx[0]!) / ((tx.at(-1)! - tx[0]!) || 1));
  const Y = (v: number) => M.h + (H - M.h - M.b) * (1 - (v - ty[0]!) / ((ty.at(-1)! - ty[0]!) || 1));
  const p = survol !== null ? pts[survol] : undefined;
  return (
    <div className="dessin-graphique" ref={ref}>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-hidden="true">
        {ty.map((t) => <g key={`y${t}`} className="grille-graphique"><line x1={M.g} x2={L - M.d} y1={Y(t)} y2={Y(t)} /><text x={M.g - 8} y={Y(t)} dy="0.32em" textAnchor="end">{formaterNombre(t)}</text></g>)}
        {tx.map((t) => <text key={`x${t}`} className="etiquette-x" x={X(t)} y={H - M.b + 18} textAnchor="middle">{formaterNombre(t)}</text>)}
        {d.etiquettes.length === 2 && <text className="titre-axe" x={L - M.d} y={H - 6} textAnchor="end">{d.etiquettes[0]} →</text>}
        {d.etiquettes.length === 2 && <text className="titre-axe" x={M.g} y={10}>↑ {d.etiquettes[1]}</text>}
        {pts.map((q, i) => (
          <g key={i} onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(null)}>
            <circle cx={X(q.x)} cy={Y(q.y)} r={12} className="cible-point" />
            <circle cx={X(q.x)} cy={Y(q.y)} r={survol === i ? 6 : 4.5} className="point-nuage" style={{ fill: couleur(0) }} />
          </g>
        ))}
      </svg>
      {p && <div className="bulle-graphique" style={{ left: `${(X(p.x) / L) * 100}%`, top: `${(Y(p.y) / H) * 100}%` } as CSSProperties} role="status">{formaterNombre(p.x)} ; {formaterNombre(p.y)}</div>}
    </div>
  );
}

function TableauDonnees({ type, d }: { type: TypeGraphique; d: Donnees }) {
  return (
    <details className="donnees-graphique">
      <summary>Voir les données</summary>
      {type === "nuage"
        ? <table><thead><tr><th>{d.etiquettes[0] ?? "x"}</th><th>{d.etiquettes[1] ?? "y"}</th></tr></thead><tbody>{(d.points ?? []).map((p, i) => <tr key={i}><td>{formaterNombre(p.x)}</td><td>{formaterNombre(p.y)}</td></tr>)}</tbody></table>
        : <table><thead><tr><th />{d.series.map((s, i) => <th key={i}>{s.nom}</th>)}</tr></thead>
            <tbody>{d.etiquettes.map((e, i) => <tr key={i}><th>{e}</th>{d.series.map((s, k) => <td key={k}>{s.valeurs[i] === null ? "—" : formaterNombre(s.valeurs[i]!)}</td>)}</tr>)}</tbody></table>}
    </details>
  );
}
