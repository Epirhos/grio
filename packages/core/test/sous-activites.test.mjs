import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrerParVue, vueDEspace, vueEtendue } from "../dist/index.js";

const espaces = [{ id: "sport" }, { id: "basket", parentId: "sport" }, { id: "etir", parentId: "sport" }, { id: "maths" }];
const creneaux = [{ id: 1, espaceId: "sport" }, { id: 2, espaceId: "basket" }, { id: 3, espaceId: "etir" }, { id: 4, espaceId: "maths" }];

test("une vue sur une activité montre ses sous-activités", () => {
  const v = vueEtendue({ id: "v", nom: "Sport", espaceIds: ["sport"] }, espaces);
  assert.deepEqual(filtrerParVue(creneaux, v).map((c) => c.id), [1, 2, 3]);
});

test("vue d'un espace : seul, ou avec ses enfants", () => {
  assert.deepEqual(filtrerParVue(creneaux, vueDEspace({ id: "basket", nom: "Basket" }, espaces)).map((c) => c.id), [2]);
  assert.deepEqual(filtrerParVue(creneaux, vueDEspace({ id: "sport", nom: "Sport" }, espaces)).map((c) => c.id), [1, 2, 3]);
  assert.equal(vueEtendue(null, espaces), null);
});

import { estPresence } from "../dist/index.js";
test("présence : cours et travail se vivent, le sport se démarre", () => {
  assert.equal(estPresence({ type: "cours", titre: "Maths" }), true);
  assert.equal(estPresence({ type: "activite", titre: "Travail" }, { type: "activite", nom: "Travail" }), true);
  assert.equal(estPresence({ type: "activite", titre: "Basket" }, { type: "activite", nom: "Sport" }), false);
  assert.equal(estPresence({ type: "activite", titre: "Basket" }, { type: "activite", nom: "Sport", presence: true }), true);
  assert.equal(estPresence({ type: "revision", titre: "Révision cours" }), false);
});
