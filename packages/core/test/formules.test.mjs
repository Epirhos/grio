import { test } from "node:test";
import assert from "node:assert/strict";
import { blocFormule, formuleEnFin, formuleEnTete } from "../dist/index.js";

test("formules en ligne : règle de Pandoc", () => {
  assert.deepEqual(formuleEnTete("$x^2$ et plus"), { raw: "$x^2$", latex: "x^2" });
  assert.deepEqual(formuleEnTete("$\\frac{a}{b}$"), { raw: "$\\frac{a}{b}$", latex: "\\frac{a}{b}" });
  assert.deepEqual(formuleEnTete("$a$"), { raw: "$a$", latex: "a" });
  assert.deepEqual(formuleEnTete("$]0\\,;+\\infty[$"), { raw: "$]0\\,;+\\infty[$", latex: "]0\\,;+\\infty[" });
  for (const texte of ["$ et 10 $", "$5 et 10$2", "$ x$", "$x $", "$$x$$", "$\n$", "$$", "$a\nb$"]) assert.equal(formuleEnTete(texte), null, texte);
});

test("argent : « 5 $ et 10 $ » ne devient jamais une formule", () => {
  const texte = "Le ticket coûte 5 $ et le menu 10 $.";
  for (let i = 0; i < texte.length; i++) if (texte[i] === "$") assert.equal(formuleEnTete(texte.slice(i)), null);
  assert.equal(formuleEnTete("$5 et $10"), null);
  assert.equal(formuleEnTete("$. Un dollar échappé \\$x$ reste"), null);
  assert.equal(formuleEnTete("$, et $x$"), null);
});

test("pendant la frappe", () => {
  assert.deepEqual(formuleEnFin("Soit $f(x)=x^2$"), { index: 5, raw: "$f(x)=x^2$", latex: "f(x)=x^2" });
  assert.equal(formuleEnFin("coûte 5 $"), null);
  assert.equal(formuleEnFin("de 5 $ à 10 $"), null);
  assert.equal(formuleEnFin("$$x$$"), null);
});

test("blocs", () => {
  assert.deepEqual(blocFormule("$$\n\\int_0^1 x\\,dx\n$$\nsuite"), { raw: "$$\n\\int_0^1 x\\,dx\n$$", latex: "\\int_0^1 x\\,dx" });
  assert.equal(blocFormule("$$ $$"), null);
});

test("lexique et cartes ignorent l'intérieur des formules", async () => {
  const { definitionsDe, cartesDe, masquerFormules } = await import("../dist/index.js");
  assert.equal(masquerFormules("a $x$ b").length, "a $x$ b".length);
  assert.deepEqual(definitionsDe({ id: "n", texte: "On pose $f := x^2$ ici\nDérivée := $f'(x)$ limite du taux" }).map((d) => d.terme), ["Dérivée"]);
  const c = cartesDe({ id: "n", texte: "? Que vaut $a::b$ :: $c$" });
  assert.equal(c[0].question, "Que vaut $a::b$");
  assert.equal(c[0].reponse, "$c$");
});
