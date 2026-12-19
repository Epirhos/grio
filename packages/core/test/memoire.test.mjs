import { test } from "node:test";
import assert from "node:assert/strict";
import { reviser, rappel, intervalle, apercu, cartesDe, empreinte, fileDuJour } from "../dist/index.js";

const J = 86400000;
const t0 = "2027-01-11T09:00:00.000Z";
const plus = (iso, j) => new Date(Date.parse(iso) + j * J).toISOString();

test("FSRS-5 : R = 90 % à t = S, intervalle = S pour 90 %", () => {
  assert.ok(Math.abs(rappel(10, 10) - 0.9) < 1e-9);
  assert.ok(Math.abs(intervalle(7) - 7) < 1e-9);
});

test("FSRS-5 : premières révisions (stabilités initiales par défaut)", () => {
  const a = apercu(undefined, t0);
  assert.deepEqual(a, { 1: 1, 2: 1, 3: 3, 4: 16 });
  const m = reviser(undefined, 3, t0);
  assert.ok(Math.abs(m.stabilite - 3.173) < 1e-9);
  assert.ok(m.difficulte > 1 && m.difficulte < 10);
});

test("FSRS-5 : « Bien » à l'échéance fait grandir l'intervalle ; « Oublié » le réduit", () => {
  let m = reviser(undefined, 3, t0);
  const m2 = reviser(m, 3, m.echeance);
  assert.ok(m2.stabilite > m.stabilite * 2, `${m2.stabilite}`);
  const oubli = reviser(m2, 1, m2.echeance);
  assert.ok(oubli.stabilite < m2.stabilite);
  assert.equal(oubli.oublis, 1);
  assert.equal(Math.round((Date.parse(oubli.echeance) - Date.parse(m2.echeance)) / J), 1);
  // Difficile < Bien < Facile
  const a = apercu(m2, m2.echeance);
  assert.ok(a[2] <= a[3] && a[3] < a[4], JSON.stringify(a));
});

test("cartes : multi-lignes, « :: », ligne vide, questions identiques fusionnées", () => {
  const n = { id: "n1", texte: "# Cours\n? Définition d'une limite\nPour tout ε…\nil existe N.\n\nTexte libre\n? TCP ou UDP pour la VoIP :: UDP\n\\? Échappée\nRéponse échappée\n? Sans réponse" };
  const c = cartesDe(n);
  assert.deepEqual(c.map((x) => [x.question, x.reponse]), [
    ["Définition d'une limite", "Pour tout ε…\nil existe N."],
    ["TCP ou UDP pour la VoIP", "UDP"],
    ["Échappée", "Réponse échappée"],
    ["Sans réponse", ""],
  ]);
  assert.equal(c[0].id, `n1:${empreinte("définition d'une LIMITE")}`); // stable malgré casse/accents
});

test("file du jour : dues d'abord, nouvelles limitées", () => {
  const cartes = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
  const etats = { a: reviser(undefined, 3, t0), b: reviser(undefined, 4, t0) };
  const f = fileDuJour(cartes, etats, { maintenant: plus(t0, 4), nouvellesParJour: 2, nouvellesDejaVues: 1 });
  assert.deepEqual(f.dues.map((c) => c.id), ["a"]);
  assert.deepEqual(f.nouvelles.map((c) => c.id), ["c"]);
});

import { etatsDepuisJournal, fusionnerJournaux, rapprocher, resoudreAlias, similarite, entrelacer, secondesParCarte, debutJourRevision, aCompleter } from "../dist/index.js";

const E = (id, carteId, date, note, extra = {}) => ({ id, carteId, date, note, question: "Q", noteId: "n1", ...extra });

test("journal : l'état se recalcule en rejouant ; deux appareils fusionnent", () => {
  const pc = [E("r1", "c", t0, 3)];
  const tel = [E("r1", "c", t0, 3), E("r2", "c", plus(t0, 3), 3)];
  const j = fusionnerJournaux(pc, tel);
  assert.equal(j.length, 2);
  const e = etatsDepuisJournal(j);
  assert.equal(e.c.revisions, 2);
  const direct = reviser(reviser(undefined, 3, t0), 3, plus(t0, 3));
  assert.equal(e.c.stabilite, direct.stabilite);
});

test("question retouchée : l'historique suit (alias), une autre question non", () => {
  const avant = cartesDe({ id: "n1", texte: "? Quelle est la couche du protocole TCP\nTransport\n? Port HTTPS\n443" });
  const journal = avant.map((c, i) => E(`r${i}`, c.id, t0, 3, { question: c.question }));
  const apres = cartesDe({ id: "n1", texte: "? Quelle est la couche du protocole TCP ?\nTransport\n? Qui a inventé le Web\nTim Berners-Lee" });
  const alias = rapprocher(apres, journal, {});
  assert.equal(Object.keys(alias).length, 1);
  assert.equal(resoudreAlias(avant[0].id, alias), apres[0].id);
  const etats = etatsDepuisJournal(journal, alias);
  assert.ok(etats[apres[0].id]);
  assert.ok(!etats[apres[1].id]);
  assert.ok(similarite("Port HTTPS", "Qui a inventé le Web") < 0.3);
});

test("file : à compléter exclues, plafond des dues, retard signalé", () => {
  const cartes = Array.from({ length: 5 }, (_, i) => ({ id: `k${i}`, reponse: i === 4 ? "" : "r" }));
  const etats = Object.fromEntries(cartes.map((c) => [c.id, reviser(undefined, 3, t0)]));
  const f = fileDuJour(cartes, etats, { maintenant: plus(t0, 10), plafondDues: 2 });
  assert.deepEqual([f.dues.length, f.retard], [2, 2]);
  assert.equal(aCompleter({ reponse: "  " }), true);
});

test("entrelacer les cours, durée médiane, jour qui commence à 4 h", () => {
  assert.deepEqual(entrelacer(["m1", "m2", "m3", "c1", "a1"], (x) => x[0]).join(""), "m1c1a1m2m3");
  assert.equal(secondesParCarte([]), 10);
  assert.equal(secondesParCarte([E("a", "c", t0, 3, { duree: 8 }), E("b", "c", t0, 3, { duree: 20 }), E("d", "c", t0, 3, { duree: 12 })]), 12);
  const nuit = new Date(2027, 0, 12, 1, 30);
  assert.equal(debutJourRevision(nuit).getDate(), 11);
  assert.equal(debutJourRevision(new Date(2027, 0, 12, 9)).getHours(), 4);
});

import { noteVersFichier, fichierVersNote } from "../dist/index.js";
test("note privée : l'en-tête garde le drapeau", () => {
  const f = noteVersFichier({ id: "a1", titre: "Journal", texte: "x", modifieLe: t0, privee: true });
  assert.match(f, /\nprivee: true\n/);
  assert.equal(fichierVersNote(f, "z").privee, true);
  assert.equal(fichierVersNote(noteVersFichier({ id: "a2", titre: "t", texte: "x", modifieLe: t0 }), "z").privee, undefined);
});
