import { test } from "node:test";
import assert from "node:assert/strict";
import { deplacer, redimensionner, etendreAuxSuivantes, suivantesDeSerie, appliquer } from "../dist/index.js";

// Série hebdo du lundi 18:00–19:00, sur le passage à l'heure d'été (29 mars 2027).
const off = (d) => (d >= "2027-03-28" ? "+02:00" : "+01:00");
const decalage = (d) => off(d);
const occ = (i, d) => ({ id: `o${i}`, debut: `${d}T18:00:00${off(d)}`, fin: `${d}T19:00:00${off(d)}`, type: "activite", titre: "Basket", sourceId: "manuel", serieId: "s1" });
const serie = [occ(1, "2027-03-15"), occ(2, "2027-03-22"), occ(3, "2027-03-29"), occ(4, "2027-04-05")];
let n = 0;
const nouvelId = () => `n${++n}`;

test("suivantes : même série, après seulement", () => {
  assert.deepEqual(suivantesDeSerie(serie[1], serie).map((c) => c.id), ["o3", "o4"]);
  assert.deepEqual(suivantesDeSerie({ ...serie[1], serieId: undefined }, serie), []);
});

test("déplacer : même décalage d'heure murale, à travers le changement d'heure ; scission", () => {
  const apres = deplacer(serie[1], "2027-03-23", "17:30", decalage); // mardi 17:30
  const apresListe = serie.map((c) => (c.id === "o2" ? apres : c));
  const ch = etendreAuxSuivantes(serie[1], apres, apresListe, nouvelId, decalage);
  const res = appliquer(apresListe, ch);
  const o3 = res.find((c) => c.id === "o3");
  assert.equal(o3.debut, "2027-03-30T17:30:00+02:00");
  assert.equal(o3.fin, "2027-03-30T18:30:00+02:00");
  assert.equal(res.find((c) => c.id === "o1").serieId, "s1"); // passée intacte
  assert.equal(res.find((c) => c.id === "o2").serieId, o3.serieId);
  assert.notEqual(o3.serieId, "s1");
});

test("redimensionner : nouvelle durée appliquée", () => {
  const apres = redimensionner(serie[0], 90, decalage);
  const ch = etendreAuxSuivantes(serie[0], apres, serie.map((c) => (c.id === "o1" ? apres : c)), nouvelId, decalage);
  const res = appliquer(serie, ch);
  assert.equal(res.find((c) => c.id === "o4").fin, "2027-04-05T19:30:00+02:00");
});

test("supprimer les suivantes", () => {
  const ch = etendreAuxSuivantes(serie[2], null, serie, nouvelId, decalage);
  assert.deepEqual(ch.retires.map((c) => c.id), ["o4"]);
});
