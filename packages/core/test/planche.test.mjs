import { test } from "node:test";
import assert from "node:assert/strict";
import { plancheVide, ajouterObjet, retirerObjets, relier, segmentFleche, ancrage, boiteObjet, bornesPlanche, plancheEnMarkdown, versNote, renvoisDeNotes, plancheValide, deplacerObjet, OBJETS_MAX } from "../dist/index.js";

const T = "2026-12-20T10:00:00Z";
const base = () => {
  let p = plancheVide("n1", T);
  p = ajouterObjet(p, { id: "a", type: "postit", x: 0, y: 0, texte: "Couche transport", teinte: 0 }, T);
  p = ajouterObjet(p, { id: "b", type: "texte", x: 400, y: 0, l: 240, texte: "TCP fiable" }, T);
  p = ajouterObjet(p, { id: "c", type: "renvoi", x: 0, y: 400, cible: { type: "note", id: "n7" } }, T);
  p = ajouterObjet(p, { id: "d", type: "source", x: 400, y: 400, url: "https://fr.wikipedia.org/wiki/TCP", citation: "Protocole orienté connexion", auteur: "Wikipédia" }, T);
  p = ajouterObjet(p, { id: "e", type: "postit", x: 0, y: 700, texte: "[ ] Faire le schéma", teinte: 2 }, T);
  return relier(relier(p, "a", "b", "f1", T), "b", "a", "f2", T);
};

test("flèches accrochées aux bords, pas de doublon, suivies au déplacement", () => {
  const p = base();
  assert.equal(p.fleches.length, 1);
  const s = segmentFleche(p, p.fleches[0]);
  assert.equal(s.x1, 180);
  assert.ok(s.x2 >= 400 && s.x2 < 410, String(s.x2)); // boîtes de hauteurs différentes : flèche un peu oblique
  assert.deepEqual(ancrage({ x: 0, y: 0, l: 100, h: 100 }, { x: 0, y: 300, l: 100, h: 100 }), { x: 50, y: 100 });
  const p2 = { ...p, objets: p.objets.map((o) => (o.id === "b" ? deplacerObjet(o, 100, 0) : o)) };
  assert.ok(segmentFleche(p2, p2.fleches[0]).x2 >= 500);
});

test("retirer un objet retire ses flèches ; plafond d'objets", () => {
  const p = retirerObjets(base(), ["b"], T);
  assert.equal(p.fleches.length, 0);
  let q = plancheVide("x", T);
  for (let i = 0; i < OBJETS_MAX + 3; i++) q = ajouterObjet(q, { id: `o${i}`, type: "postit", x: i, y: 0, texte: "", teinte: 0 }, T);
  assert.equal(q.objets.length, OBJETS_MAX);
});

test("tracé simplifié, boîte et bornes", () => {
  const pts = Array.from({ length: 100 }, (_, i) => ({ x: i, y: 0, p: 0.5 }));
  const p = ajouterObjet(plancheVide("n", T), { id: "t", type: "trace", x: 0, y: 0, trait: { id: "t", outil: "stylo", couleur: "ink", e: 2, points: pts } }, T);
  assert.ok(p.objets[0].trait.points.length < 5);
  assert.deepEqual(boiteObjet(p.objets[0]), { x: -2, y: -2, l: 103, h: 4 });
  assert.deepEqual(bornesPlanche(base()), { x: 0, y: 0, l: 680, h: 880 });
});

test("Markdown, transformer en note, renvois, validation", () => {
  const p = base();
  const md = plancheEnMarkdown(p, "Réseaux", (c) => (c.id === "n7" ? "Modèle OSI" : "?"));
  assert.match(md, /## Liens\n\n- Couche transport → TCP fiable/);
  assert.match(md, /\[\[Modèle OSI\]\]/);
  assert.match(md, /« Protocole orienté connexion » — Wikipédia \(https:\/\/fr\.wikipedia\.org\/wiki\/TCP\)/);
  assert.deepEqual(versNote(p), { liste: "- Couche transport\n- TCP fiable", taches: ["Faire le schéma"] });
  assert.deepEqual(renvoisDeNotes(p), ["n7"]);
  assert.ok(plancheValide(p));
  assert.ok(!plancheValide({ ...p, objets: [{ id: "z", type: "source", x: 0, y: 0, url: "javascript:x", citation: "" }] }));
  assert.ok(!plancheValide({ ...p, objets: [{ id: "z", type: "postit", x: 0, y: 0, texte: "", teinte: 9 }] }));
});
