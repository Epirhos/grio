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

test("note « À ranger » : pas d'espace dans l'en-tête, relue sans espace", () => {
  const { espaceId: _e, ...sansEspace } = note;
  const f = noteVersFichier(sansEspace);
  assert.ok(!f.includes("espace:"));
  assert.deepEqual(fichierVersNote(f, "x"), sansEspace);
  assert.equal(fichierVersNote("Idée en vrac", "v1").espaceId, undefined);
});

test("création et créneau conservés dans l'en-tête", () => {
  const n = { ...note, creeLe: "2026-12-18T09:00:00.000Z", creneauId: "c-42" };
  assert.deepEqual(fichierVersNote(noteVersFichier(n), "x"), n);
});

test("titreDeNote : titre, sinon première ligne nettoyée, 60 caractères", async () => {
  const { titreDeNote, noteVide } = await import("../dist/index.js");
  assert.equal(titreDeNote({ titre: " RSA ", texte: "x" }), "RSA");
  assert.equal(titreDeNote({ titre: "", texte: "\n## Le **chiffrement** [RSA](https://x.y)\nsuite" }), "Le chiffrement RSA");
  assert.equal(titreDeNote({ titre: "", texte: "? Pourquoi DH seul ?" }), "Pourquoi DH seul ?");
  assert.equal(titreDeNote({ titre: "", texte: "- [ ] relire le cours" }), "relire le cours");
  assert.equal(titreDeNote({ titre: "", texte: "a".repeat(80) }).length, 60);
  assert.equal(titreDeNote({ titre: "", texte: "  " }), "Sans titre");
  assert.equal(noteVide({ titre: "", texte: " \n " }), true);
});
