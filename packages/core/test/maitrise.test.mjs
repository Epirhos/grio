import { test } from "node:test";
import assert from "node:assert/strict";
import { bilanMaitrise, estEvaluation, niveauCarte, projectionControle, regularite } from "../dist/index.js";

const T = Date.parse("2026-12-21T10:00:00+01:00");
const m = (s, derniere) => ({ stabilite: s, difficulte: 5, derniere, echeance: "", revisions: 2, oublis: 0 });

test("niveau d'une carte : jamais vue = à apprendre, sinon rappel prédit", () => {
  assert.equal(niveauCarte(undefined, T), "neuf");
  assert.equal(niveauCarte(m(100, "2026-12-20T10:00:00+01:00"), T), "acquis");
  assert.equal(niveauCarte(m(4, "2026-12-01T10:00:00+01:00"), T), "fragile");
});

test("notion : jamais une moyenne ; peu de cartes ; fragiles d'abord", () => {
  const ok = m(100, "2026-12-20T10:00:00+01:00"), bof = m(4, "2026-12-01T10:00:00+01:00");
  const cartes = [], etats = {};
  const ajout = (note, esp, liste) => liste.forEach((e, i) => { const id = `${note}-${i}`; cartes.push({ id, noteId: note, espaceId: esp }); if (e) etats[id] = e; });
  ajout("n1", "ma", [ok, ok, ok, ok, bof]);      // 80 % acquises → acquis
  ajout("n2", "ma", [ok, ok, ok, bof, bof]);     // 60 % → fragile (la moyenne aurait pu dire « acquis »)
  ajout("n3", "ma", [ok, ok]);                   // 2 revues → peu
  ajout("n4", "ph", [ok, ok, ok, null, null, null, null]); // moitié neuve → à apprendre
  const { notions, cours } = bilanMaitrise(cartes, etats, T);
  assert.deepEqual(notions.map((n) => `${n.noteId}:${n.etat}`), ["n2:fragile", "n4:a_apprendre", "n3:peu", "n1:acquis"]);
  assert.deepEqual(cours.get("ma"), { acquis: 9, fragile: 3, neuf: 0, total: 12, revues: 12 });
});

test("projection : fourchette, seulement à partir de 10 cartes revues", () => {
  const cartes = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}` }));
  const etats = Object.fromEntries(cartes.map((c, i) => [c.id, m(i < 6 ? 200 : 2, "2026-12-20T10:00:00+01:00")]));
  const jourJ = Date.parse("2027-01-15T08:00:00+01:00");
  assert.deepEqual(projectionControle(cartes, etats, T, jourJ), { bas: 6, haut: 12 });
  assert.equal(projectionControle(cartes.slice(0, 9), etats, T, jourJ), null);
  assert.ok(estEvaluation("Contrôle maths") && estEvaluation("DS de physique") && !estEvaluation("Exposé histoire"));
});

test("régularité : jours distincts sur 7 jours glissants", () => {
  const jl = (d) => d.toISOString().slice(0, 10);
  const now = new Date("2026-12-21T12:00:00Z");
  assert.equal(regularite(["2026-12-21T08:00:00Z", "2026-12-21T09:00:00Z", "2026-12-18T08:00:00Z", "2026-12-10T08:00:00Z"], now, jl), 2);
});
