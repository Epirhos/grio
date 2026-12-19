import { test } from "node:test";
import assert from "node:assert/strict";
import { copier, collerSemaine, collerJour, deplacer, redimensionner, dureeMinutes, aimanter, conflits } from "../dist/index.js";

let n = 0;
const id = () => `n${++n}`;
const c = (i, debut, fin, extra = {}) => ({ id: i, titre: i, type: "cours", sourceId: "ics:edt", debut, fin, ...extra });
const lundi = c("a", "2027-01-11T08:00:00+01:00", "2027-01-11T10:00:00+01:00", { serieId: "s1" });
const mercredi = c("b", "2027-01-13T14:00:00+01:00", "2027-01-13T15:30:00+01:00");

test("coller une semaine : mêmes jours et heures, nouveaux ids, hors série, source manuel", () => {
  const pp = copier([mercredi, lundi]);
  assert.equal(pp.lundi, "2027-01-11");
  const res = collerSemaine(pp, "2027-01-20", id); // n'importe quel jour de la semaine cible
  assert.deepEqual(res.map((x) => [x.debut, x.fin]), [
    ["2027-01-20T14:00:00+01:00", "2027-01-20T15:30:00+01:00"],
    ["2027-01-18T08:00:00+01:00", "2027-01-18T10:00:00+01:00"],
  ]);
  assert.ok(res.every((x) => x.sourceId === "manuel" && !x.serieId && x.id.startsWith("n")));
});

test("coller sur un jour garde l'écart entre jours", () => {
  const res = collerJour(copier([lundi, mercredi]), "2027-01-14", id);
  assert.deepEqual(res.map((x) => x.debut.slice(0, 10)), ["2027-01-14", "2027-01-16"]);
});

test("déplacer garde la durée, sort de la série ; passage de minuit", () => {
  const d = deplacer(lundi, "2027-01-12", "23:00");
  assert.equal(d.debut, "2027-01-12T23:00:00+01:00");
  assert.equal(d.fin, "2027-01-13T01:00:00+01:00");
  assert.equal(d.serieId, undefined);
  assert.equal(d.id, "a");
});

test("durée en heure murale et redimensionnement (15 min minimum)", () => {
  assert.equal(dureeMinutes(mercredi), 90);
  assert.equal(redimensionner(mercredi, 45).fin, "2027-01-13T14:45:00+01:00");
  assert.equal(redimensionner(mercredi, 3).fin, "2027-01-13T14:15:00+01:00");
  assert.equal(aimanter(52), 45);
  assert.equal(aimanter(53), 60);
});

test("décalage de fuseau recalculé (changement d'heure)", () => {
  const d = deplacer(lundi, "2027-03-29", "08:00", (date) => (date >= "2027-03-28" ? "+02:00" : "+01:00"));
  assert.equal(d.debut, "2027-03-29T08:00:00+02:00");
});

test("chevauchement signalé après collage", () => {
  const res = collerSemaine(copier([mercredi]), "2027-01-11", id);
  assert.equal(conflits(res, [mercredi]).length, 1);
});

import { appliquer, inverser, changement } from "../dist/index.js";
test("un changement inversé rend exactement l'état d'avant", () => {
  const avant = [lundi, mercredi];
  const deplace = deplacer(mercredi, "2027-01-14", "09:00");
  const ajout = c("z", "2027-01-15T10:00:00+01:00", "2027-01-15T11:00:00+01:00");
  const ch = changement("test", { ajoutes: [ajout], retires: [lundi], modifies: [{ avant: mercredi, apres: deplace }] });
  const apres = appliquer(avant, ch);
  assert.deepEqual(apres.map((x) => x.id), ["b", "z"]);
  assert.equal(apres[0].debut, "2027-01-14T09:00:00+01:00");
  const retour = appliquer(apres, inverser(ch));
  assert.deepEqual([...retour].sort((a, b) => a.id.localeCompare(b.id)), avant);
});

import { voies } from "../dist/index.js";
test("voies : chevauchements côte à côte, le reste en pleine largeur", () => {
  const v = voies([
    c("x", "2027-01-11T08:00:00+01:00", "2027-01-11T10:00:00+01:00"),
    c("y", "2027-01-11T09:00:00+01:00", "2027-01-11T11:00:00+01:00"),
    c("z", "2027-01-11T10:00:00+01:00", "2027-01-11T12:00:00+01:00"),
    c("w", "2027-01-11T14:00:00+01:00", "2027-01-11T15:00:00+01:00"),
  ]);
  assert.deepEqual(Object.fromEntries(v), { x: { i: 0, n: 2 }, y: { i: 1, n: 2 }, z: { i: 0, n: 2 }, w: { i: 0, n: 1 } });
});
