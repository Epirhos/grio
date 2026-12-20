import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluerGrille, nombreDe, celluleDe, nomColonne } from "../dist/index.js";

const G = [
  ["Matière", "Note", "Coef"],
  ["Maths", "14,5", "4"],
  ["Physique", "12", "3"],
  ["Anglais", "16", "2"],
  ["Moyenne", "=ARRONDI(SOMME(B2:B4)/NB(B2:B4);2)", "=SOMME(C2:C4)"],
];

test("SOMME, MOYENNE, NB, ARRONDI, décimales françaises", () => {
  const r = evaluerGrille(G);
  assert.equal(r[4][1], "14,17");
  assert.equal(r[4][2], "9");
  assert.equal(evaluerGrille([["1", "2", "=MOYENNE(A1:B1)"]])[0][2], "1,5");
  assert.equal(evaluerGrille([["3", "=MIN(A1;10)+MAX(A1;10)*2"]])[0][1], "23");
  assert.equal(r[0][0], "Matière", "le texte reste du texte");
});

test("moyenne pondérée, priorités, puissance, SI", () => {
  const g = [...G.slice(0, 4), ["Pondérée", "=ARRONDI((B2*C2+B3*C3+B4*C4)/SOMME(C2:C4);2)", '=SI(B5>=10;"Admis";"Pas encore")']];
  const r = evaluerGrille(g);
  assert.equal(r[4][1], "14");
  assert.equal(r[4][2], "Admis");
  assert.equal(evaluerGrille([["=2+3*4^2"]])[0][0], "50");
  assert.equal(evaluerGrille([["=-(2-5)"]])[0][0], "3");
});

test("erreurs nettes : division par zéro, cycle, nom inconnu, référence absente", () => {
  assert.equal(evaluerGrille([["=1/0"]])[0][0], "#DIV/0");
  assert.equal(evaluerGrille([["=B1", "=A1"]])[0][0], "#CYCLE");
  assert.equal(evaluerGrille([["=SUPPRIMER()"]])[0][0], "#NOM");
  assert.equal(evaluerGrille([["=Z99"]])[0][0], "#REF");
  assert.equal(evaluerGrille([['=alert("x")']])[0][0], "#NOM");
  assert.equal(evaluerGrille([["=1+"]])[0][0], "#ERREUR");
});

test("outils : nombres, cellules, colonnes", () => {
  assert.equal(nombreDe("1 200,5"), 1200.5);
  assert.equal(nombreDe("12 %"), 0.12);
  assert.equal(nombreDe("abc"), null);
  assert.deepEqual(celluleDe("B3"), { c: 1, l: 2 });
  assert.deepEqual(celluleDe("AA1"), { c: 26, l: 0 });
  assert.equal(nomColonne(27), "AB");
});

import { lireGraphique, ecrireGraphique, donneesEcrites, donneesDeTableau, graduations, texteAlternatif } from "../dist/index.js";

test("graphique : lire, réécrire, données écrites", () => {
  const s = lireGraphique("type: camembert\ntitre: Mon temps\nMaths: 12\nPhysique: 8,5\n\nbruit");
  assert.equal(s.type, "camembert"); assert.equal(s.titre, "Mon temps");
  const d = donneesEcrites(s);
  assert.deepEqual(d.etiquettes, ["Maths", "Physique"]);
  assert.deepEqual(d.series[0].valeurs, [12, 8.5]);
  assert.deepEqual(lireGraphique(ecrireGraphique(s)).lignes, s.lignes);
  const m = donneesEcrites(lireGraphique("séries: Maths; Physique\nLundi: 2; 3\nMardi: 1; 4"));
  assert.deepEqual(m.series.map((x) => x.nom), ["Maths", "Physique"]);
  assert.deepEqual(m.series[1].valeurs, [3, 4]);
  assert.equal(lireGraphique("type: inconnu").type, "barres");
});

test("graphique depuis un tableau : formules calculées, colonnes texte ignorées, nuage", () => {
  const d = donneesDeTableau(G, "barres");
  assert.deepEqual(d.series.map((s) => s.nom), ["Note", "Coef"]);
  assert.equal(d.etiquettes.at(-1), "Moyenne");
  assert.ok(Math.abs(d.series[0].valeurs.at(-1) - 14.17) < 1e-9);
  const n = donneesDeTableau([["", "Heures", "Note"], ["a", "1", "8"], ["b", "3", "12"]], "nuage");
  assert.deepEqual(n.points, [{ x: 1, y: 8 }, { x: 3, y: 12 }]);
  assert.match(texteAlternatif("barres", "Bulletin", d), /^Barres « Bulletin ». Note : Maths 14,5/);
});

test("graduations rondes", () => {
  assert.deepEqual(graduations(0, 17), [0, 5, 10, 15, 20]);
  assert.deepEqual(graduations(0, 1), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.ok(graduations(3, 3).length >= 2);
});
