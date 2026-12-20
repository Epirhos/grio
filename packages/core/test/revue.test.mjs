import { test } from "node:test";
import assert from "node:assert/strict";
import { bilanSemaine, semaineARevoir, siAlorsValide } from "../dist/index.js";

test("semaineARevoir : dimanche 17 h par défaut, fenêtre de 60 h", () => {
  assert.equal(semaineARevoir("2026-12-20", "16:59"), null); // dimanche avant l'heure
  assert.equal(semaineARevoir("2026-12-20", "17:00"), "2026-12-14");
  assert.equal(semaineARevoir("2026-12-21", "09:00"), "2026-12-14"); // lundi : semaine passée
  assert.equal(semaineARevoir("2026-12-23", "04:59"), "2026-12-14");
  assert.equal(semaineARevoir("2026-12-23", "05:00"), null);
  assert.equal(semaineARevoir("2026-12-18", "12:00"), null);
  assert.equal(semaineARevoir("2026-12-18", "18:00", { jour: 4, heure: "17:00" }), "2026-12-14"); // vendredi
});

const tache = (id, p) => ({ id, titre: id, dependances: [], etat: "a_faire", notionIds: [], assignees: [], ...p });
const cr = (id, debut, fin, p = {}) => ({ id, debut, fin, type: "cours", titre: id, sourceId: "manuel", ...p });
let n = 0;
const base = (p) => bilanSemaine({
  lundi: "2026-12-14", maintenant: "2026-12-20T18:00:00+01:00", taches: [], creneaux: [], espaces: [], notes: [], revisions: [],
  jourLocal: (iso) => iso.slice(0, 10), nouvelId: () => `n${++n}`, ...p,
});

test("bilan : fait, objectifs réalisés, révisions, notes", () => {
  const b = base({
    taches: [
      tache("rendu", { etat: "fait", faiteLe: "2026-12-16T10:00:00+01:00" }),
      tache("ancien", { etat: "fait", faiteLe: "2026-12-10T10:00:00+01:00" }),
      tache("sous", { etat: "fait", faiteLe: "2026-12-16T10:00:00+01:00", parentId: "rendu" }),
    ],
    espaces: [{ id: "basket", nom: "Basket", type: "activite", objectif: { unite: "seances", valeur: 3 } }],
    creneaux: [
      cr("b1", "2026-12-15T18:00:00+01:00", "2026-12-15T19:30:00+01:00", { espaceId: "basket" }),
      cr("b2", "2026-12-17T18:00:00+01:00", "2026-12-17T19:30:00+01:00", { espaceId: "basket" }),
      cr("b3", "2026-12-20T19:00:00+01:00", "2026-12-20T20:00:00+01:00", { espaceId: "basket" }), // pas encore eu lieu
    ],
    revisions: ["2026-12-15T08:00:00+01:00", "2026-12-21T08:00:00+01:00"],
    notes: [{ creeLe: "2026-12-18T08:00:00+01:00", modifieLe: "2026-12-18T08:00:00+01:00" }],
  });
  assert.deepEqual(b.faites.map((t) => t.id), ["rendu"]);
  assert.equal(b.objectifs[0].fait, 2);
  assert.equal(b.revisions, 1);
  assert.equal(b.notes, 1);
});

test("à replacer : retard ou bientôt dû sans assez de temps prévu, ordre d'échéance", () => {
  const b = base({
    taches: [
      tache("retard", { echeance: "2026-12-18T12:00:00+01:00" }),
      tache("couverte", { echeance: "2026-12-22T12:00:00+01:00", dureeEstimee: 60 }),
      tache("partielle", { echeance: "2026-12-21T12:00:00+01:00", dureeEstimee: 120 }),
      tache("loin", { echeance: "2027-01-20T12:00:00+01:00" }),
      tache("lachee", { echeance: "2026-12-18T12:00:00+01:00", etat: "abandonne" }),
      tache("sans", {}),
    ],
    creneaux: [
      cr("s1", "2026-12-21T09:00:00+01:00", "2026-12-21T10:00:00+01:00", { tacheId: "couverte" }),
      cr("s2", "2026-12-21T08:00:00+01:00", "2026-12-21T09:00:00+01:00", { tacheId: "partielle" }),
    ],
  });
  assert.deepEqual(b.aReplacer.map((t) => t.id), ["retard", "partielle"]);
});

test("semaine suivante : échéances, charge, conflits signalés une fois", () => {
  const b = base({
    taches: [tache("exam", { echeance: "2026-12-24T09:00:00+01:00" })],
    creneaux: [
      cr("a", "2026-12-21T09:00:00+01:00", "2026-12-21T11:00:00+01:00", { sourceId: "ecole" }),
      cr("b", "2026-12-21T10:00:00+01:00", "2026-12-21T12:00:00+01:00", { sourceId: "ecole" }),
    ],
  });
  assert.deepEqual(b.aVenir.map((t) => t.id), ["exam"]);
  assert.equal(b.chargeParJour[0], 240);
  assert.equal(b.conflits.length, 1);
});

test("copier : créneaux faits main seulement, sans doublon (idempotent)", () => {
  const sport = cr("sport", "2026-12-16T18:00:00+01:00", "2026-12-16T19:00:00+01:00");
  const b = base({
    creneaux: [
      sport,
      cr("lecture", "2026-12-17T18:00:00+01:00", "2026-12-17T19:00:00+01:00"),
      cr("importe", "2026-12-15T08:00:00+01:00", "2026-12-15T10:00:00+01:00", { sourceId: "abo-1" }),
      cr("seance", "2026-12-15T14:00:00+01:00", "2026-12-15T15:00:00+01:00", { tacheId: "t" }),
      // déjà copié la semaine suivante
      cr("sport2", "2026-12-23T18:00:00+01:00", "2026-12-23T19:00:00+01:00", { titre: "sport" }),
    ],
  });
  assert.deepEqual(b.aCopier.map((c) => [c.titre, c.debut]), [["lecture", "2026-12-24T18:00:00+01:00"]]);
  assert.equal(b.premierUsage, false);
  assert.equal(base({}).premierUsage, true);
});

test("si… alors : une ligne courte", () => {
  assert.ok(siAlorsValide("Si mardi après le cours, alors 30 min de plan"));
  assert.ok(!siAlorsValide("  "));
  assert.ok(!siAlorsValide("a\nb"));
  assert.ok(!siAlorsValide("x".repeat(161)));
});

import { suggestionSiAlors as sug } from "../dist/index.js";
test("ébauche si… alors : créneau, échéance, ou situation ; jamais d'heure inventée", () => {
  assert.equal(sug({ creneau: { jour: "mardi", heure: "17:00" }, etape: "Exercice 1" }), "Si c'est mardi 17 h, alors je commence par « Exercice 1 »");
  assert.equal(sug({ creneau: { jour: "jeudi", heure: "09:30" } }), "Si c'est jeudi 9 h 30, alors je fais les 10 premières minutes");
  assert.equal(sug({ echeance: "jeudi" }), "Si je rentre de cours avant jeudi, alors je fais les 10 premières minutes");
  assert.ok(!/\d+ h/.test(sug({})));
});
