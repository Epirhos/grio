import { test } from "node:test";
import assert from "node:assert/strict";
import { passagesSens, plusProches, fusionnerRecherche, cosinus, PASSAGES_MAX } from "../dist/index.js";

test("passages : syntaxe retirée, taille bornée, nombre borné", () => {
  const p = passagesSens({ id: "n", titre: "Cellule", texte: "## La mitochondrie\n\nElle produit l'**ATP**. Voir [[Respiration|la respiration]].\n\n![x](pieces/a.jpg)" });
  assert.equal(p.length, 1);
  assert.equal(p[0].texte, "Cellule. La mitochondrie Elle produit l' ATP . Voir la respiration.");
  const long = passagesSens({ id: "l", texte: Array.from({ length: 1200 }, (_, i) => `Paragraphe ${i} avec un peu de texte pour remplir la note.`).join("\n\n") });
  assert.equal(long.length, PASSAGES_MAX);
  assert.ok(long.every((x) => x.texte.length <= 1100));
});

test("plus proches : seuil, meilleur passage par note", () => {
  const v = (x, y) => { const n = Math.hypot(x, y); return [x / n, y / n]; };
  const index = [
    { passage: { noteId: "a", rang: 0, texte: "a0" }, vecteur: v(1, 0.1) },
    { passage: { noteId: "a", rang: 1, texte: "a1" }, vecteur: v(1, 0.5) },
    { passage: { noteId: "b", rang: 0, texte: "b0" }, vecteur: v(0, 1) },
  ];
  const r = plusProches(v(1, 0), index.map((x) => x));
  assert.deepEqual(r.map((x) => [x.noteId, x.passage]), [["a", "a0"]]);
  assert.ok(Math.abs(cosinus(v(1, 0), v(1, 0)) - 1) < 1e-9);
});

test("fusion : les deux listes, origine signalée", () => {
  const f = fusionnerRecherche(["x", "y"], ["z", "x"]);
  assert.equal(f[0].id, "x");
  assert.deepEqual(f.find((e) => e.id === "z"), { id: "z", seulementSens: true });
  assert.equal(f.find((e) => e.id === "y").seulementSens, false);
});
