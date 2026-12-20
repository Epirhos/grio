import { test } from "node:test";
import assert from "node:assert/strict";
import { estimerTokens, elaguer, passagesPertinents, masquerSecrets, fusionRRF } from "../dist/index.js";

test("élaguer retire ce qui ne porte rien", () => {
  assert.deepEqual(elaguer({ a: 1, b: null, c: "", d: [], e: { f: undefined, g: [null, 2] } }), { a: 1, e: { g: [2] } });
});

test("passages : note courte entière, note longue ciblée par la question", () => {
  assert.equal(passagesPertinents("Court.", "x", 100).complet, true);
  const remplissage = (n) => Array.from({ length: n }, (_, i) => `Paragraphe ${i} sur des généralités historiques sans rapport particulier avec le sujet.`).join("\n\n");
  const md = `# Introduction\n\n${remplissage(30)}\n\n# Photosynthèse\n\nLa chlorophylle capte la lumière ; la photosynthèse produit du glucose et du dioxygène.\n\n# Fin\n\n${remplissage(30)}`;
  const s = passagesPertinents(md, "Comment marche la photosynthèse ?", 120);
  assert.equal(s.complet, false);
  assert.ok(s.passages.some((p) => p.texte.includes("chlorophylle")));
  assert.ok(s.passages.length < 5 && s.omis > 50);
  assert.deepEqual(s.sommaire, ["Introduction", "Photosynthèse", "Fin"]);
  assert.ok(estimerTokens(s.passages.map((p) => p.texte).join("")) <= 120);
  const debut = passagesPertinents(md, undefined, 80);
  assert.ok(debut.passages[0].texte.startsWith("Paragraphe 0"));
});

test("secrets masqués, texte ordinaire intact", () => {
  const { texte, masques } = masquerSecrets("clé sk-ant-abcdefghijklmnop1234 ; mot de passe : Chat2024! ; IBAN FR76 3000 6000 0112 3456 7890 189 ; carte 4111 1111 1111 1111 ; écrire à prof@lycee.fr ou 06 12 34 56 78. En 1789, 25 000 personnes.");
  assert.equal(masques, 6);
  assert.ok(!/sk-ant|Chat2024|FR76|4111|prof@|06 12/.test(texte), texte);
  assert.ok(texte.includes("En 1789, 25 000 personnes."));
});

test("fusion RRF : ce qui est bien classé partout passe devant", () => {
  assert.deepEqual(fusionRRF([["a", "b", "c"], ["b", "a", "d"]]).slice(0, 2).sort(), ["a", "b"]);
  assert.equal(fusionRRF([["x", "b"], ["b", "y"]])[0], "b");
});
