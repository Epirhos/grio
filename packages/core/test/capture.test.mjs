import { test } from "node:test";
import assert from "node:assert/strict";
import { ajouterIdee, analyserSaisie, genreCapture, raccourciValide, titreIdees } from "../dist/index.js";

const ctx = { aujourdhui: "2027-01-11", heureActuelle: "10:00", espaces: [] };

test("idée par défaut, tâche ou créneau seulement si une date est comprise", () => {
  assert.equal(genreCapture(analyserSaisie("relire le chapitre sur TCP", ctx)), "idee");
  assert.equal(genreCapture(analyserSaisie("Rendre CER jeudi 18h", ctx)), "tache");
  assert.equal(genreCapture(analyserSaisie("Basket mardi 19h-20h30", ctx)), "creneau");
  assert.equal(genreCapture(analyserSaisie("Rendre CER jeudi 18h", ctx), true), "idee");
});

test("une note d'idées par jour, une ligne par idée", () => {
  let t = ajouterIdee("", "appeler le tuteur", "09:12");
  t = ajouterIdee(t, "idée de sujet :\n les réseaux maillés", "14:30");
  assert.equal(t, "- 09:12 · appeler le tuteur\n- 14:30 · idée de sujet : les réseaux maillés\n");
  assert.match(titreIdees("2027-01-11"), /^Idées du 11 janvier/);
});

test("raccourcis acceptés", () => {
  for (const r of ["Ctrl+Alt+Space", "CmdOrCtrl+Shift+Space", "Alt+Shift+I", "Ctrl+Shift+F9"]) assert.ok(raccourciValide(r), r);
  for (const r of ["Space", "Shift+A", "Ctrl+Ctrl+A", "Ctrl+Alt+Shift+Super+A", "Ctrl+Enter", "Ctrl+Alt+é", ""]) assert.ok(!raccourciValide(r), r);
});
