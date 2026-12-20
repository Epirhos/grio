import { test } from "node:test";
import assert from "node:assert/strict";
import { simplifier, toucheTrait, gommer, selectionLasso, encoder, decoder, boite, deplacerTrait, largeurEn, contour, fusionnerBlocs } from "../dist/index.js";

const ligne = (id, x0, x1, y = 50) => ({ id, outil: "stylo", couleur: "ink", e: 2, points: Array.from({ length: 21 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / 20, y, p: 0.5 })) });

test("simplifier : une droite devient 2 points, une courbe garde sa forme", () => {
  assert.equal(simplifier(ligne("a", 0, 100).points).length, 2);
  const arc = Array.from({ length: 200 }, (_, i) => ({ x: Math.cos(i / 40) * 100, y: Math.sin(i / 40) * 100, p: 0.5 }));
  const s = simplifier(arc);
  assert.ok(s.length > 8 && s.length < 100, String(s.length));
});

test("gomme objet et gomme partielle", () => {
  const t = ligne("a", 0, 200);
  assert.ok(toucheTrait(t, 100, 52, 3));
  assert.ok(!toucheTrait(t, 100, 70, 3));
  let n = 0;
  const morceaux = gommer(t, 100, 50, 5, () => `m${n++}`);
  assert.equal(morceaux.length, 2);
  assert.equal(morceaux[0].id, "a");
  assert.ok(morceaux[0].points.at(-1).x < 95 && morceaux[1].points[0].x > 105);
});

test("lasso : la majorité des points dans le contour", () => {
  const traits = [ligne("dedans", 10, 40), ligne("dehors", 300, 400), ligne("moitie", 80, 160)];
  const contour = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
  assert.deepEqual(selectionLasso(traits, contour), ["dedans"]);
  const b = boite([deplacerTrait(traits[0], 10, 5)]);
  assert.equal(Math.round(b.x), 18); assert.equal(Math.round(b.y), 53);
});

test("stockage : un trait par ligne, aller-retour à 0,1 près, lignes hostiles ignorées", () => {
  const bloc = { version: 1, id: "b1", hauteur: 420, papier: "seyes", legende: "Schéma TCP", effaces: [], traits: [ligne("a", 0.04, 333.37), { ...ligne("h", 0, 50), outil: "surligneur", couleur: "subject-amber" }] };
  const texte = encoder(bloc);
  assert.equal(texte.split("\n").length, 3);
  const relu = decoder(texte);
  assert.equal(relu.papier, "seyes"); assert.equal(relu.legende, "Schéma TCP");
  assert.equal(relu.traits[1].outil, "surligneur");
  assert.ok(Math.abs(relu.traits[0].points.at(-1).x - 333.37) <= 0.05);
  const hostile = texte + '\n{"id":"<script>","o":"s","c":"ink","e":2,"d":"1,2,3"}\n{"id":"ok","o":"s","c":"url(javascript:1)","e":2,"d":"1,2,3"}\npas du json';
  assert.equal(decoder(hostile).traits.length, 2);
  assert.equal(decoder("nimporte"), null);
});

test("fusion de blocs : union, effacements respectés, commutative et idempotente", () => {
  const base = { version: 1, id: "b", hauteur: 420, papier: "blanc", effaces: [], traits: [ligne("t1", 0, 10)] };
  const pc = { ...base, traits: [...base.traits, ligne("t2", 0, 20)] };
  const tel = { ...base, effaces: ["t1"], traits: [ligne("t3", 0, 30)] };
  const ab = fusionnerBlocs(pc, tel), ba = fusionnerBlocs(tel, pc);
  assert.deepEqual(ab.traits.map((t) => t.id), ["t2", "t3"]);
  assert.deepEqual(encoder(ab), encoder(ba));
  assert.deepEqual(encoder(fusionnerBlocs(ab, ab)), encoder(ab));
});

test("contour SVG : chemin fermé", () => {
  assert.match(contour(ligne("a", 0, 100)), /^M.*Z$/);
  assert.match(contour({ ...ligne("a", 0, 0), points: [{ x: 5, y: 5, p: 0.5 }] }), /a/);
});

test("largeur : la pression module le stylo, pas le surligneur", () => {
  const t = ligne("a", 0, 1);
  assert.ok(largeurEn(t, 1) > largeurEn(t, 0));
  assert.equal(largeurEn({ ...t, outil: "surligneur" }, 0), largeurEn({ ...t, outil: "surligneur" }, 1));
});
