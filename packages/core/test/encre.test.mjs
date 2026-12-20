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

import { sansEncre, blocsDe, fusionnerTexteEncre, PLAFONDS, titreDeNote, cartesDe, fusionner, versionnerTout, horlogeNeuve } from "../dist/index.js";

const bloc = (id, traits, extra = {}) => "```grio-encre\n" + encoder({ version: 1, id, hauteur: 420, papier: "ligne", effaces: [], traits, ...extra }) + "\n```";

test("texte sans encre : recherche, titre, cartes, IA", () => {
  const t = bloc("b1", [ligne("t1", 0, 9)], { legende: "Schéma \u0060du handshake" }) + "\n\n? Question\nRéponse";
  assert.equal(blocsDe(t).length, 1);
  assert.equal(blocsDe(t)[0].legende, "Schéma du handshake"); // l'accent grave fermerait le bloc Markdown
  assert.match(sansEncre(t), /^\[écriture manuscrite : Schéma/);
  assert.ok(!sansEncre(t).includes("{"));
  assert.equal(titreDeNote({ titre: "", texte: t }).startsWith("[écriture"), true);
  assert.equal(cartesDe({ id: "n", texte: t }).length, 1);
});

test("plafonds : un bloc piégé est borné sans geler", () => {
  const enorme = Array.from({ length: 20 }, (_, i) => `{"id":"t${i}","o":"s","c":"ink","e":2,"d":"${Array(PLAFONDS.nombresParTrait / 3).fill("1,1,0").join(",")}"}`).join("\n");
  const t0 = performance.now();
  const b = decoder(`{"v":1,"id":"b"}\n${enorme}\n{"id":"loin","o":"s","c":"ink","e":2,"d":"99999999999,0,0"}`);
  assert.ok(performance.now() - t0 < 2000);
  assert.ok(b.traits.reduce((s, t) => s + t.points.length * 3, 0) <= PLAFONDS.nombresParBloc);
  assert.ok(!b.traits.some((t) => t.id === "loin"));
});

test("fusion de notes : seule l'encre diffère → union des traits, sans copie", () => {
  const avant = `Intro\n\n${bloc("b1", [ligne("t1", 0, 9)])}\n\nFin`;
  const pc = avant.replace(/```grio-encre\n[\s\S]*?\n```/, bloc("b1", [ligne("t1", 0, 9), ligne("t2", 0, 20)]));
  const tel = avant.replace(/```grio-encre\n[\s\S]*?\n```/, bloc("b1", [ligne("t3", 0, 30)], { effaces: ["t1"] }));
  const fusion = fusionnerTexteEncre(pc, tel);
  assert.deepEqual(blocsDe(fusion)[0].traits.map((t) => t.id), ["t2", "t3"]);
  assert.equal(fusionnerTexteEncre(pc, tel.replace("Fin", "Fin modifiée")), null);

  const note = (texte, modifieLe) => ({ id: "n1", titre: "Schéma", texte, modifieLe });
  const base = versionnerTout({ espaces: [], taches: [], creneaux: [], vues: [], notes: [note(avant, "a")], tombes: [], journal: [], alias: {} }, horlogeNeuve("A"), 1000);
  const commun = base.etat.notes[0];
  const A = { ...base.etat, notes: [{ ...note(pc, "b"), hlc: "00000001a-0000-A", sync: commun.hlc }] };
  const B = { ...base.etat, notes: [{ ...note(tel, "c"), hlc: "00000001b-0000-B", sync: commun.hlc }] };
  const { replique, resume } = fusionner(A, B, horlogeNeuve("A"), 5000);
  assert.equal(resume.conflits.length, 0);
  assert.equal(replique.notes.length, 1);
  assert.deepEqual(blocsDe(replique.notes[0].texte)[0].traits.map((t) => t.id), ["t2", "t3"]);
});
