import { test } from "node:test";
import assert from "node:assert/strict";
import { IndexNotes, disposer, vueCarte, degres, NOEUDS_CARTE_MAX } from "../dist/index.js";

// 1 000 notes réalistes : ~600 mots chacune, 3 liens en moyenne.
function notes(n) {
  const mots = "cours réseau protocole couche transport adresse paquet routage chimie molécule énergie histoire guerre traité économie marché".split(" ");
  return Array.from({ length: n }, (_, i) => {
    const corps = Array.from({ length: 600 }, (_, j) => mots[(i * 7 + j * 3) % mots.length]).join(" ");
    const liens = [1, 2, 3].map((d) => `[[Note ${(i * 13 + d * 101) % n}]]`).join(" ");
    return { id: `n${i}`, titre: `Note ${i}`, texte: `${corps}\n\n${liens}`, modifieLe: new Date(2026, 0, 1, 0, i).toISOString() };
  });
}
const chrono = (f) => { const t = performance.now(); const r = f(); return [r, performance.now() - t]; };

test("1 000 notes : index, recherche, graphe et carte dans le budget", () => {
  const ns = notes(1000);
  const ix = new IndexNotes();
  const [, tIndex] = chrono(() => ix.maj(ns));
  // Une frappe dans une note : seule cette note est réanalysée.
  const modif = ns.map((n, i) => (i === 500 ? { ...n, texte: n.texte + " ajout" } : n));
  const [, tFrappe] = chrono(() => ix.maj(modif));
  const [res, tCherche] = chrono(() => ix.chercher("protocole transport", 50));
  const [g, tGraphe] = chrono(() => ix.graphe());
  const [v, tVue] = chrono(() => vueCarte(g, null));
  const [, tDispo] = chrono(() => disposer(v.graphe));
  const [vv] = chrono(() => vueCarte(g, "n42"));
  console.log({ tIndex, tFrappe, tCherche, tGraphe, tVue, tDispo, noeuds: g.noeuds.length, aretes: g.aretes.length });
  assert.ok(res.length > 0);
  assert.ok(g.noeuds.length > 900);
  assert.equal(v.mode, "plus-reliees");
  assert.ok(v.graphe.noeuds.length <= NOEUDS_CARTE_MAX);
  assert.equal(vv.mode, "voisinage");
  assert.ok(vv.graphe.noeuds.includes("n42") && vv.graphe.noeuds.length <= NOEUDS_CARTE_MAX);
  // Budgets (machine de CI lente comprise) : ouvrir l'écran < 300 ms au total, une frappe < 30 ms.
  assert.ok(tFrappe < 30, `frappe ${tFrappe} ms`);
  assert.ok(tCherche < 100, `recherche ${tCherche} ms`);
  assert.ok(tGraphe + tVue + tDispo < 300, `carte ${tGraphe + tVue + tDispo} ms`);
});

test("disposition : linéaire, déterministe, 1 000 nœuds sans gel", () => {
  const g = { noeuds: Array.from({ length: 1000 }, (_, i) => `n${i}`), aretes: Array.from({ length: 1500 }, (_, i) => [`n${i % 1000}`, `n${(i * 37 + 11) % 1000}`]) };
  const [a, t] = chrono(() => disposer(g));
  const b = disposer(g);
  assert.ok(t < 1500, `${t} ms`);
  assert.deepEqual(a.get("n5"), b.get("n5"));
  for (const p of a.values()) assert.ok(p.x >= 0.05 && p.x <= 0.95 && p.y >= 0.05 && p.y <= 0.95);
  assert.equal(degres({ noeuds: ["a", "b", "c"], aretes: [["a", "b"], ["a", "c"]] }).get("a"), 2);
});
