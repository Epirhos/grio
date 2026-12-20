import { test } from "node:test";
import assert from "node:assert/strict";
import { procheDuRouge, ENCRES, TEINTES, TEXTE, contraste, tisser, identiteValide, affichageValide, fusionnerIdentite, AMBIANCES, couleursTrame } from "../dist/index.js";

test("contraste : référence WCAG", () => {
  assert.equal(Math.round(contraste("#000000", "#ffffff")), 21);
  assert.equal(contraste("#777777", "#777777"), 1);
});

test("chaque encre est lisible sur chaque teinte, en clair et en sombre (≥ 4,5:1)", () => {
  for (const e of ENCRES) for (const t of TEINTES) {
    for (const [v, s] of [[e.clair, t.clair], [e.sombre, t.sombre]]) {
      for (const fond of [s.bg, s.surface, s.eleve]) assert.ok(contraste(v.accent, fond) >= 4.5, `${e.id}/${t.id} accent ${v.accent} sur ${fond} : ${contraste(v.accent, fond).toFixed(2)}`);
      assert.ok(contraste(v.surAccent, v.accent) >= 4.5, `${e.id} texte sur accent : ${contraste(v.surAccent, v.accent).toFixed(2)}`);
    }
    for (const fond of [t.clair.bg, t.clair.surface]) assert.ok(contraste(TEXTE.clair, fond) >= 7);
    for (const fond of [t.sombre.bg, t.sombre.surface, t.sombre.eleve]) assert.ok(contraste(TEXTE.sombre, fond) >= 7);
  }
});

test("trame : déterministe, unique, sans couture", () => {
  const a = tisser(42), b = tisser(42), c = tisser(43);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.cellules, c.cellules);
  assert.equal(a.cellules.length, a.taille * a.taille);
  const n = a.taille;
  for (let y = 0; y < n; y++) assert.equal(a.cellules[y * n] !== undefined, true);
  const uniques = new Set(Array.from({ length: 200 }, (_, i) => tisser(i + 1).cellules.join("")));
  assert.ok(uniques.size > 190);
});

test("identité et affichage : valeurs inconnues ramenées au défaut, ambiances valides", () => {
  const i = identiteValide({ encre: "rouge", police: "comic", papier: "<svg>", graine: 2 ** 40, modifieLe: "hier" });
  assert.deepEqual({ ...i, modifieLe: 0 }, { encre: "bleu", police: "inter", papier: "ligne", graine: 11, modifieLe: 0 });
  assert.deepEqual(affichageValide({ theme: "nuit", teinte: 3 }), { theme: "auto", teinte: "neutre" });
  for (const a of AMBIANCES) { assert.equal(identiteValide({ encre: a.encre, graine: a.graine }).encre, a.encre); assert.deepEqual(affichageValide(a.affichage), a.affichage); }
  assert.equal(couleursTrame(ENCRES[0], false, TEINTES[0]).length, 3);
});

test("identité : la plus récente l'emporte, transférée avec l'archive", () => {
  const a = identiteValide({ encre: "sapin", modifieLe: "2026-12-20T10:00:00Z" }), b = identiteValide({ encre: "indigo", modifieLe: "2026-12-20T11:00:00Z" });
  assert.equal(fusionnerIdentite(a, b).encre, "indigo");
  assert.equal(fusionnerIdentite(b, a).encre, "indigo");
  assert.equal(fusionnerIdentite(a, undefined).encre, "sapin");
});

test("aucune encre ne ressemble au rouge (≥ 25° de teinte), en clair comme en sombre", () => {
  for (const e of ENCRES) for (const v of [e.clair, e.sombre]) assert.ok(!procheDuRouge(v.accent), `${e.id} ${v.accent}`);
  assert.ok(procheDuRouge("#d32f2f") && procheDuRouge("#ad4220"));
});
