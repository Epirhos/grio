import { test } from "node:test";
import assert from "node:assert/strict";
import { fichierVersNote, noteVersFichier } from "../dist/index.js";

const note = { id: "n-1", titre: 'Le "RSA" : clé\npublique', espaceId: "cyber", texte: "# Titre\n\n? Pourquoi ?\n", modifieLe: "2026-12-19T10:00:00.000Z" };

test("aller-retour sans perte, même avec guillemets et retour à la ligne dans le titre", () => {
  const f = noteVersFichier(note);
  assert.equal(f.split("\n").filter((l) => l === "---").length, 2);
  assert.deepEqual(fichierVersNote(f, "x", "y"), note);
});

test("identifiant dangereux refusé à l'écriture", () => {
  assert.throws(() => noteVersFichier({ ...note, id: "../../etc/passwd" }));
});

test("fichier écrit à la main, sans en-tête", () => {
  const n = fichierVersNote("# Idées roman\r\nLéa part.", "f1", "ecriture");
  assert.equal(n.titre, "Idées roman"); assert.equal(n.espaceId, "ecriture"); assert.equal(n.id, "f1");
});

test("identifiant d'en-tête invalide remplacé", () => {
  assert.equal(fichierVersNote("---\nid: ../x\ntitre: \"a\"\n---\n", "sur", "e").id, "sur");
});

test("questions : lignes « ? », y compris échappées en Markdown", async () => {
  const { questionsDe } = await import("../dist/index.js");
  assert.deepEqual(questionsDe("## Titre\n\n? Pourquoi ?\n\n\\? Comment ?\n\nTexte ?\n?"), ["Pourquoi ?", "Comment ?"]);
});
