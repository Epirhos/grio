// Tests du cœur, sur le build (npm test). Aujourd'hui fictif : samedi 19 décembre 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyserSaisie, placerTache } from "../dist/index.js";

const espaces = [
  { id: "cyber", nom: "Cybersécurité" }, { id: "maths", nom: "Mathématiques" },
  { id: "basket", nom: "Basket" }, { id: "travail", nom: "Travail (alternance)" },
];
const ctx = { aujourdhui: "2026-12-19", heureActuelle: "10:00", espaces };

test("tâche avec matière, jour, heure et durée", () => {
  assert.deepEqual(analyserSaisie("Rendre CER cyber jeudi 18h 2h", ctx), {
    genre: "tache", titre: "Rendre CER", espaceId: "cyber", echeance: { date: "2026-12-24", heure: "18:00" }, dureeMinutes: 120,
  });
});

test("créneau hebdomadaire avec plage", () => {
  assert.deepEqual(analyserSaisie("Basket mardi 19h-20h30 chaque semaine", ctx), {
    genre: "creneau", titre: "Basket", espaceId: "basket", date: "2026-12-22", debut: "19:00", fin: "20:30", hebdomadaire: true,
  });
});

test("« maths » reconnu, « demain », minutes", () => {
  const r = analyserSaisie("Exercices maths demain 45 min", ctx);
  assert.equal(r.espaceId, "maths"); assert.equal(r.titre, "Exercices");
  assert.deepEqual(r.echeance, { date: "2026-12-20", heure: "23:59" }); assert.equal(r.dureeMinutes, 45);
});

test("« travailler » ne colle pas à l'espace Travail", () => {
  assert.equal(analyserSaisie("Travailler le partiel", ctx).espaceId, undefined);
});

test("heure déjà passée sans jour : demain", () => {
  assert.deepEqual(analyserSaisie("Appeler Zoé 9h", ctx).echeance, { date: "2026-12-20", heure: "09:00" });
});

test("texte libre : tâche sans date", () => {
  assert.deepEqual(analyserSaisie("Acheter un stylet", ctx), { genre: "tache", titre: "Acheter un stylet" });
});

const dec = () => "+01:00";
let n = 0; const nouvelId = () => `p${++n}`;

test("placement : évite les créneaux, une séance par jour, avant l'échéance", () => {
  const existants = [
    { id: "a", titre: "Cours", type: "cours", sourceId: "x", debut: "2026-12-21T08:00:00+01:00", fin: "2026-12-21T12:00:00+01:00" },
  ];
  const tache = { id: "t", titre: "CER", echeance: "2026-12-22T18:00:00+01:00", dureeEstimee: 150, espaceId: "cyber" };
  const { propositions, manque } = placerTache(tache, existants, { maintenant: { date: "2026-12-21", heure: "07:10" }, decalage: dec, nouvelId });
  assert.deepEqual(propositions.map((p) => [p.debut, p.fin]), [
    ["2026-12-21T12:00:00+01:00", "2026-12-21T13:30:00+01:00"],
    ["2026-12-22T08:00:00+01:00", "2026-12-22T09:00:00+01:00"],
  ]);
  assert.equal(manque, 0);
  assert.equal(propositions[0].tacheId, "t"); assert.equal(propositions[0].type, "travail");
});

test("placement honnête : signale le manque de temps", () => {
  const plein = [{ id: "a", titre: "Stage", type: "entreprise", sourceId: "x", debut: "2026-12-21T08:00:00+01:00", fin: "2026-12-21T20:30:00+01:00" }];
  const r = placerTache({ id: "t", titre: "Rapport", echeance: "2026-12-21T21:00:00+01:00", dureeEstimee: 120 }, plein, { maintenant: { date: "2026-12-21", heure: "08:00" }, decalage: dec, nouvelId });
  assert.equal(r.propositions.length, 1);
  assert.equal(r.propositions[0].debut, "2026-12-21T20:30:00+01:00");
  assert.equal(r.manque, 90);
});

test("heures écrites avec espace (« 18 h », « 20 h 30 »)", () => {
  const ctx = { aujourdhui: "2026-12-20", heureActuelle: "10:00", espaces: [{ id: "c", nom: "CER" }] };
  const a = analyserSaisie("CER prosit 3 pour jeudi 18 h", ctx);
  assert.equal(a.titre, "prosit 3");
  assert.deepEqual(a.echeance, { date: "2026-12-24", heure: "18:00" });
  const b = analyserSaisie("Basket mardi 19 h - 20 h 30 chaque semaine", ctx);
  assert.equal(b.debut, "19:00"); assert.equal(b.fin, "20:30");
});
