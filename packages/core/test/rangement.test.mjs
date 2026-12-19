import { test } from "node:test";
import assert from "node:assert/strict";
import { suggererRangement } from "../dist/index.js";

const E = (id, type = "matiere", archive = false) => ({ id, nom: id, type, ...(archive ? { archive } : {}) });
const espaces = [E("cyber"), E("maths"), E("anglais"), E("basket", "activite"), E("vieux", "matiere", true)];
const maintenant = new Date("2027-01-12T10:00:00+01:00");
const c = (espaceId, debut, fin) => ({ espaceId, debut: `2027-01-12T${debut}:00+01:00`, fin: `2027-01-12T${fin}:00+01:00` });

test("cours en cours : rangement certain, et en tête", () => {
  const r = suggererRangement(espaces, [c("maths", "09:00", "11:00"), c("anglais", "14:00", "15:00")], [], maintenant);
  assert.equal(r.certain, "maths");
  assert.deepEqual(r.ordre.slice(0, 2), ["maths", "anglais"]);
});

test("aucun cours maintenant : rien d'imposé, prochain puis précédent d'abord, archivés exclus", () => {
  const r = suggererRangement(espaces, [c("cyber", "07:00", "09:30"), c("anglais", "11:00", "12:00")], [], maintenant);
  assert.equal(r.certain, undefined);
  assert.deepEqual(r.ordre, ["anglais", "cyber", "maths", "basket"]);
});

test("deux créneaux simultanés : on ne devine pas", () => {
  const r = suggererRangement(espaces, [c("maths", "09:00", "11:00"), c("basket", "09:30", "10:30")], [], maintenant);
  assert.equal(r.certain, undefined);
});

test("usage récent des notes", () => {
  const r = suggererRangement(espaces, [], [{ espaceId: "basket", modifieLe: "2027-01-11T20:00:00Z" }], maintenant);
  assert.equal(r.ordre[0], "basket");
});
