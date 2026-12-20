import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ENCRES, TEINTES, TEXTE, contraste, luminance, identiteValide, affichageValide, surfaceTeintee, couleursTrame, couleursEspace,
  graineEspace, accueilValide, tamponValide, facteurTaille, SECTIONS_ACCUEIL, nomSection, sectionsAccueil, IDENTITE_PAR_DEFAUT,
} from "../dist/index.js";

test("intensité Vive : le texte reste lisible (≥ 7:1) et l'encre visible (≥ 4,5:1) sur toutes les surfaces teintées", () => {
  for (const e of ENCRES) for (const t of TEINTES) for (const sombre of [false, true]) {
    const s = sombre ? t.sombre : t.clair, v = sombre ? e.sombre : e.clair;
    for (const i of ["sobre", "marquee", "vive"]) {
      const fond = surfaceTeintee(s.surface, v.accent, i);
      assert.ok(contraste(sombre ? TEXTE.sombre : TEXTE.clair, fond) >= 7, `${e.id} ${t.id} ${sombre} ${i} texte`);
      assert.ok(contraste(v.accent, fond) >= 4.5, `${e.id} ${t.id} ${sombre} ${i} encre ${contraste(v.accent, fond).toFixed(2)}`);
    }
  }
});

test("trame calme plus proche du fond ; seconde couleur utilisée", () => {
  const e = ENCRES[0], t = TEINTES[0];
  const ecart = (c) => Math.abs(luminance(c[0]) - luminance(t.clair.surface));
  assert.ok(ecart(couleursTrame(e, false, t, { calme: true })) < ecart(couleursTrame(e, false, t)));
  const deux = couleursTrame(e, false, t, { seconde: ENCRES[4] });
  assert.notEqual(deux[1], couleursTrame(e, false, t)[1]);
  assert.ok(ecart(couleursEspace("#2f5bd3", false, t, true)) < ecart(couleursEspace("#2f5bd3", false, t)));
});

test("trame d'espace : stable, propre à chaque espace et à chaque élève", () => {
  assert.equal(graineEspace(11, "maths"), graineEspace(11, "maths"));
  assert.notEqual(graineEspace(11, "maths"), graineEspace(11, "physique"));
  assert.notEqual(graineEspace(11, "maths"), graineEspace(12, "maths"));
  const g = graineEspace(2 ** 31 - 1, "x".repeat(50));
  assert.ok(Number.isInteger(g) && g > 0 && g < 2 ** 31);
});

test("identité « chez moi » : textes nettoyés, tampon sûr, valeurs inconnues ignorées", () => {
  const i = identiteValide({ ...IDENTITE_PAR_DEFAUT, prenom: "  Lou<script>  ", devise: "a".repeat(500), intensite: "vive", trameCalme: true, seconde: "ocre", tampon: "M1 2L3 4Q5 6 7 8Z" });
  assert.equal(i.prenom, "Lou script");
  assert.equal(i.devise.length, 120);
  assert.equal(i.intensite, "vive");
  assert.equal(i.seconde, "ocre");
  assert.equal(i.tampon, "M1 2L3 4Q5 6 7 8Z");
  const j = identiteValide({ intensite: "fluo", seconde: "rouge", prenom: "   ", tampon: "M0 0\"/><script>" });
  assert.deepEqual([j.intensite, j.seconde, j.prenom, j.tampon], [undefined, undefined, undefined, undefined]);
  assert.ok(!tamponValide("M0 0 url(x)"));
});

test("accueil à la carte : ordre gardé, doublons et inconnues ignorés, manquantes ajoutées", () => {
  const a = accueilValide([{ id: "cesoir", visible: false }, { id: "prochain", nom: "  Maintenant " }, { id: "cesoir" }, { id: "pirate" }]);
  assert.deepEqual(a.slice(0, 2), [{ id: "cesoir", visible: false }, { id: "prochain", visible: true, nom: "Maintenant" }]);
  assert.equal(a.length, SECTIONS_ACCUEIL.length);
  assert.equal(nomSection(a[1]), "Maintenant");
  assert.equal(nomSection(a[2]), "Échauffement");
  assert.deepEqual(sectionsAccueil(IDENTITE_PAR_DEFAUT).map((s) => s.id), [...SECTIONS_ACCUEIL]);
});

test("taille du texte : système par défaut, bornée sinon ; densité", () => {
  assert.equal(facteurTaille({ theme: "auto", teinte: "neutre" }, 20), 1.25);
  assert.equal(facteurTaille({ theme: "auto", teinte: "neutre", taille: 110 }, 20), 1.1);
  assert.equal(affichageValide({ taille: 300 }).taille, 125);
  assert.equal(affichageValide({ taille: 93 }).taille, 95);
  assert.equal(affichageValide({ taille: "systeme", densite: "compacte" }).densite, "compacte");
  assert.equal(affichageValide({ densite: "serree" }).densite, undefined);
});
