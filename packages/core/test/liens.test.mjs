import { test } from "node:test";
import assert from "node:assert/strict";
import { liensDe, resoudre, retroliens, mentionsNonReliees, relierMention, rechercher, grapheDesLiens, disposer, normaliser } from "../dist/index.js";

const N = (id, titre, texte, modifieLe = "2026-12-01T10:00:00Z") => ({ id, titre, texte, modifieLe });
const notes = [
  N("a", "Théorème des gendarmes", "Sert pour les limites.\nVoir [[b|Suites]] et [[Inégalités]]."),
  N("b", "", "# Suites\nUne suite converge si…\nLien retour : [[a|gendarmes]]"),
  N("c", "Inégalités", "Rappel : le théorème des gendarmes utilise des inégalités.", "2026-12-05T10:00:00Z"),
  N("d", "TD", "Rien à voir"),
];

test("liens : forme id|titre et forme titre seul", () => {
  assert.deepEqual(liensDe(notes[0].texte).map((l) => [l.cible, l.affiche]), [["b", "Suites"], ["Inégalités", "Inégalités"]]);
  assert.equal(resoudre({ cible: "inegalites" }, notes), "c");
  assert.equal(resoudre({ cible: "Inconnue" }, notes), undefined);
});

test("rétroliens avec la phrase de contexte (titre déduit de la première ligne)", () => {
  assert.deepEqual(retroliens("b", notes), [{ source: "a", contexte: "Voir Suites et Inégalités." }]);
  assert.deepEqual(retroliens("a", notes).map((r) => r.source), ["b"]);
});

test("mentions non reliées : mot entier, sans accents, pas déjà reliées, titres courts ignorés", () => {
  assert.deepEqual(mentionsNonReliees("a", notes).map((r) => r.source), ["c"]);
  assert.deepEqual(mentionsNonReliees("d", notes), []);
  assert.equal(relierMention(notes[2].texte, "a", "théorème des gendarmes"), "Rappel : le [[a|théorème des gendarmes]] utilise des inégalités.");
});

test("recherche sans accents, tous les mots, titre d'abord", () => {
  const r = rechercher("inegalite", notes);
  assert.deepEqual(r.map((x) => x.id), ["c", "a"]);
  assert.ok(r[1].extrait.includes("Inégalités"), r[1].extrait);
  assert.equal(r[1].extrait.slice(r[1].debut, r[1].debut + r[1].longueur), "Inégalité");
  assert.deepEqual(rechercher("gendarmes limites", notes).map((x) => x.id), ["a"]);
  assert.equal(normaliser("  Élève  À  "), "eleve a");
});

test("graphe : arêtes uniques, notes isolées exclues, disposition stable", () => {
  const g = grapheDesLiens(notes);
  assert.deepEqual(g.noeuds, ["a", "b", "c"]);
  assert.equal(g.aretes.length, 2);
  const p1 = disposer(g), p2 = disposer(g);
  assert.deepEqual([...p1], [...p2]);
  for (const { x, y } of p1.values()) assert.ok(x >= 0.05 && x <= 0.95 && y >= 0.05 && y <= 0.95);
});

import { IndexNotes } from "../dist/index.js";
test("index : mêmes réponses que les fonctions, sortants, cible supprimée", () => {
  const ix = new IndexNotes().maj(notes);
  assert.deepEqual(ix.chercher("inegalite").map((x) => x.id), ["c", "a"]);
  assert.deepEqual(ix.retroliens("b"), retroliens("b", notes));
  assert.deepEqual(ix.sortants("a"), [{ cible: "b", affiche: "Suites" }, { cible: "c", affiche: "Inégalités" }]);
  ix.maj(notes.filter((n) => n.id !== "b"));
  assert.deepEqual(ix.sortants("a"), [{ affiche: "Suites" }, { cible: "c", affiche: "Inégalités" }]);
  assert.deepEqual(ix.retroliens("a"), []);
});

test("index : < 50 ms par frappe sur 2 000 notes (mise à jour d'une note + recherche)", () => {
  const mots = "suite limite derivee integrale reseau routage chiffrement cle publique matrice vecteur".split(" ");
  const grand = Array.from({ length: 2000 }, (_, i) => N(`n${i}`, `Note ${i} ${mots[i % mots.length]}`,
    Array.from({ length: 40 }, (_, j) => `${mots[(i + j) % mots.length]} ligne ${j}`).join("\n") + ` [[n${(i + 1) % 2000}|suivante]]`));
  const ix = new IndexNotes().maj(grand);
  const t0 = performance.now();
  const modifiee = grand.map((n, i) => (i === 7 ? { ...n, texte: n.texte + " chiffrement" } : n));
  ix.maj(modifiee);
  const r = ix.chercher("chiffrement cle");
  ix.retroliens("n8");
  const ms = performance.now() - t0;
  assert.ok(r.length > 0);
  assert.ok(ms < 50, `${ms.toFixed(1)} ms`);
});
