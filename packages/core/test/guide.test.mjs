import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FICHES, MOMENTS, VERSION_GUIDE, chercherFiches, fichesDeVue, RACCOURCIS } from "../dist/index.js";

test("catalogue : ids uniques, trois étapes, moments connus, textes non vides", () => {
  const ids = new Set();
  const moments = new Set(MOMENTS.map((m) => m.id));
  for (const f of FICHES) {
    assert.ok(!ids.has(f.id), f.id); ids.add(f.id);
    assert.ok(moments.has(f.moment), f.id);
    assert.equal(f.etapes.length, 3, f.id);
    for (const t of [f.titre, f.resume, f.pourquoi, ...f.etapes]) assert.ok(t.trim().length > 3, f.id);
  }
  for (const m of MOMENTS) assert.ok(FICHES.some((f) => f.moment === m.id), `moment vide : ${m.id}`);
});

test("guide versionné avec l'app", () => {
  const app = JSON.parse(readFileSync(new URL("../../../apps/grio/package.json", import.meta.url), "utf8"));
  assert.equal(VERSION_GUIDE, app.version);
});

test("recherche sans accents ni casse, titre d'abord ; fiches par vue", () => {
  assert.equal(chercherFiches("planche")[0].id, "planche");
  assert.ok(chercherFiches("REVISER cartes").some((f) => f.id === "reviser"));
  assert.ok(chercherFiches("ecrire main").some((f) => f.id === "manuscrit"));
  assert.equal(chercherFiches("zzzz").length, 0);
  assert.equal(chercherFiches("").length, FICHES.length);
  assert.ok(fichesDeVue("planning").some((f) => f.id === "planning"));
  assert.deepEqual(fichesDeVue("inconnue").map((f) => f.id), ["aujourdhui"]);
  assert.ok(RACCOURCIS.some((r) => r.touches.includes("F1")));
});
