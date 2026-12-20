import { test } from "node:test";
import assert from "node:assert/strict";
import { compterMots, instantane, motsAjoutes } from "../dist/index.js";

test("compte les mots, pas la syntaxe", () => {
  assert.equal(compterMots("## Chapitre 1\n\nIl était une fois, l'aube grise — c'est-à-dire tôt."), 10);
  assert.equal(compterMots("Voir [la page](https://exemple.fr/x) et [[Notion]] : $E=mc^2$ puis `code ici`\n```\nint a = 0;\n```"), 5);
  assert.equal(compterMots("![photo](pieces/a.jpg) https://exemple.fr"), 0);
});

test("mots ajoutés : jamais négatif, nouvelles notes comprises", () => {
  const avant = instantane([{ id: "a", texte: "un deux trois" }, { id: "b", texte: "un deux trois quatre" }]);
  const apres = instantane([{ id: "a", texte: "un deux trois quatre cinq" }, { id: "b", texte: "un" }, { id: "c", texte: "nouveau texte" }]);
  assert.equal(motsAjoutes(avant, apres), 4);
});

import { bilanSemaine, motsDeLaSemaine, ecritureValide } from "../dist/index.js";
test("objectif en mots dans le bilan de la semaine", () => {
  const ecritures = [{ id: "1", espaceId: "r", date: "2026-12-15T10:00:00+01:00", mots: 400 }, { id: "2", espaceId: "r", date: "2026-12-16T10:00:00+01:00", mots: 0 }, { id: "3", espaceId: "r", date: "2026-12-08T10:00:00+01:00", mots: 900 }];
  const b = bilanSemaine({ lundi: "2026-12-14", maintenant: "2026-12-20T17:00:00+01:00", taches: [], creneaux: [], notes: [], revisions: [], ecritures,
    espaces: [{ id: "r", nom: "Roman", type: "activite", objectif: { unite: "mots", valeur: 3000 } }], jourLocal: (i) => i.slice(0, 10), nouvelId: () => "x" });
  assert.deepEqual(b.objectifs.map((o) => [o.fait, o.objectif, o.unite]), [[400, 3000, "mots"]]);
  assert.equal(motsDeLaSemaine(ecritures, "r", (d) => d >= "2026-12-14" && d < "2026-12-21"), 400);
  assert.ok(ecritureValide(ecritures[0]) && !ecritureValide({ ...ecritures[0], mots: -3 }));
});
