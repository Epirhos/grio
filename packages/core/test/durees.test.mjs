import { test } from "node:test";
import assert from "node:assert/strict";
import { dureeAjustee, enClair, facteurPour, facteursDurees, typeDeTache } from "../dist/index.js";

test("type déduit du titre, le choix de l'élève l'emporte", () => {
  assert.equal(typeDeTache({ titre: "DM de maths" }), "devoir");
  assert.equal(typeDeTache({ titre: "Exposé histoire" }), "expose");
  assert.equal(typeDeTache({ titre: "CER prosit 3" }), "projet");
  assert.equal(typeDeTache({ titre: "Réviser le contrôle de physique" }), "revision");
  assert.equal(typeDeTache({ titre: "Compte rendu TP chimie" }), "tp");
  assert.equal(typeDeTache({ titre: "Fiche de lecture Candide" }), "lecture");
  assert.equal(typeDeTache({ titre: "Appeler le club" }), "autre");
  assert.equal(typeDeTache({ titre: "DM", typeTache: "projet" }), "projet");
});

const fait = (titre, e, r, faiteLe) => ({ titre, etat: "fait", dureeEstimee: e, dureeReelle: r, faiteLe });

test("facteur : médiane des 10 dernières, dès 3, borné et arrondi", () => {
  const t = [fait("DM 1", 60, 90, "2026-12-01"), fait("DM 2", 60, 80, "2026-12-02"), fait("DM 3", 60, 300, "2026-12-03"), fait("Exposé", 60, 60, "2026-12-03")];
  const f = facteursDurees(t);
  assert.deepEqual(f.devoir, { facteur: 1.5, n: 3, manuel: false });
  assert.equal(f.expose, undefined);
  const vieux = Array.from({ length: 12 }, (_, i) => fait(`DM ${i}`, 60, i < 2 ? 600 : 60, `2026-11-${String(10 + i).padStart(2, "0")}`));
  assert.equal(facteursDurees(vieux).devoir.facteur, 1); // les 2 plus anciennes sont hors fenêtre
  assert.equal(facteursDurees([fait("DM", 60, 600, "a"), fait("DM", 60, 600, "b"), fait("DM", 60, 600, "c")]).devoir.facteur, 3);
});

test("facteur manuel et durée ajustée", () => {
  const f = facteursDurees([], { devoir: 1.24 });
  assert.deepEqual(f.devoir, { facteur: 1.2, n: 0, manuel: true });
  assert.equal(dureeAjustee(60, { facteur: 1.4, n: 3, manuel: false }), 85);
  assert.equal(dureeAjustee(60, { facteur: 1.1, n: 3, manuel: false }), null);
});

test("mesures non fiables écartées, cours + type avec repli, historique effacé", () => {
  const t = [
    { titre: "DM 1", espaceId: "ma", etat: "fait", dureeEstimee: 60, dureeReelle: 120, faiteLe: "2026-12-01" },
    { titre: "DM 2", espaceId: "ma", etat: "fait", dureeEstimee: 60, dureeReelle: 120, faiteLe: "2026-12-02" },
    { titre: "DM 3", espaceId: "ma", etat: "fait", dureeEstimee: 60, dureeReelle: 120, faiteLe: "2026-12-03" },
    { titre: "DM 4", espaceId: "hi", etat: "fait", dureeEstimee: 60, dureeReelle: 60, faiteLe: "2026-12-04" },
    { titre: "DM 5", espaceId: "hi", etat: "fait", dureeEstimee: 60, dureeReelle: 3, faiteLe: "2026-12-05" },  // abandonné
    { titre: "DM 6", espaceId: "hi", etat: "fait", dureeEstimee: 100, dureeReelle: 15, faiteLe: "2026-12-06" }, // < 20 %
  ];
  const f = facteursDurees(t);
  assert.equal(f.devoir.n, 4);
  assert.equal(facteurPour({ titre: "DM", espaceId: "ma" }, f).facteur, 2);
  assert.equal(facteurPour({ titre: "DM", espaceId: "hi" }, f).n, 4); // repli sur le type
  assert.equal(facteursDurees(t, {}, "2026-12-03").devoir, undefined);
  assert.equal(enClair(85), "1 h 25");
  assert.equal(enClair(45), "45 min");
});
