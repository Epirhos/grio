import { test } from "node:test";
import assert from "node:assert/strict";
import { appliquerSemainesTypes, modeleSuivant, modeleValide, versModele } from "../dist/index.js";

const decalage = () => "+01:00";
let n = 0;
const nouvelId = () => `n${++n}`;
const A = { id: "a", nom: "Semaine A", elements: [{ jour: 0, debut: "18:00", fin: "19:30", titre: "Basket", type: "activite", espaceId: "bk" }] };
const B = { id: "b", nom: "Semaine B", elements: [{ jour: 2, debut: "14:00", fin: "16:00", titre: "Piscine", type: "activite" }] };

test("versModele garde l'heure murale et le jour", () => {
  const m = versModele([{ id: "x", debut: "2026-12-16T18:00:00+01:00", fin: "2026-12-16T19:00:00+01:00", type: "cours", titre: "Sport", sourceId: "manuel" }], "A", "m1");
  assert.deepEqual(m.elements[0], { jour: 2, debut: "18:00", fin: "19:00", titre: "Sport", type: "cours" });
});

test("une semaine sur deux, vacances sautées", () => {
  const r = appliquerSemainesTypes({ modeles: [A], lundi: "2027-01-06", semaines: 3, unSurDeux: true, vacances: ["2027-01-18"], existants: [], nouvelId, decalage });
  assert.deepEqual(r.plan.map((p) => p.lundi), ["2027-01-04", "2027-02-01"]);
  assert.deepEqual(r.sautees, ["2027-01-18"]);
  assert.equal(r.creneaux[0].debut, "2027-01-04T18:00:00+01:00");
});

test("alternance A/B", () => {
  const r = appliquerSemainesTypes({ modeles: [A, B], lundi: "2027-01-04", semaines: 4, existants: [], nouvelId, decalage });
  assert.deepEqual(r.plan.map((p) => p.modele), ["Semaine A", "Semaine B", "Semaine A", "Semaine B"]);
  assert.equal(r.creneaux.length, 4);
});

test("pas de doublon, conflits signalés", () => {
  const existants = [
    { id: "e1", debut: "2027-01-04T18:00:00+01:00", fin: "2027-01-04T19:30:00+01:00", type: "activite", titre: "Basket", sourceId: "manuel", espaceId: "bk" },
    { id: "e2", debut: "2027-01-11T19:00:00+01:00", fin: "2027-01-11T20:00:00+01:00", type: "cours", titre: "Cours du soir", sourceId: "abo" },
  ];
  const r = appliquerSemainesTypes({ modeles: [A], lundi: "2027-01-04", semaines: 2, existants, nouvelId, decalage });
  assert.equal(r.doublons, 1);
  assert.equal(r.creneaux.length, 1);
  assert.equal(r.conflits.length, 1);
});

test("modèle suivant et validation", () => {
  assert.equal(modeleSuivant([A, B], "a").id, "b");
  assert.equal(modeleSuivant([A, B], "b").id, "a");
  assert.equal(modeleSuivant([A, B]).id, "a");
  assert.ok(modeleValide(A));
  assert.ok(!modeleValide({ ...A, elements: [{ ...A.elements[0], debut: "25:00" }] }));
  assert.ok(!modeleValide({ ...A, nom: " " }));
});
