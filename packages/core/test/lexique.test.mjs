import { test } from "node:test";
import assert from "node:assert/strict";
import { soulignable, definitionsDe, lexique, occurrences, notionsDe, absentesDuResume, normaliser } from "../dist/index.js";

test("définitions : « Terme := déf », pas les cartes « ? », pas les phrases", () => {
  const d = definitionsDe({ id: "n1", espaceId: "e1", texte: "- **Handshake** := échange initial en 3 temps\n? TCP := transport\nPort :: 443 (champ Dataview, ignoré)\nUne phrase très longue qui contient := mais pas un terme car elle a beaucoup trop de mots\nTTL :=" });
  assert.deepEqual(d.map((x) => [x.terme, x.definition]), [["Handshake", "échange initial en 3 temps"]]);
});

test("lexique : regroupement sans accents, deux définitions différentes gardées", () => {
  const l = lexique([
    { id: "a", texte: "Énergie := capacité à produire un travail" },
    { id: "b", texte: "energie := capacité à produire un travail" },
    { id: "c", texte: "Énergie := grandeur conservée" },
  ]);
  assert.equal(l.get("energie").length, 2);
});

test("occurrences : mot entier, accents, pluriel, terme le plus long d'abord", () => {
  const t = "Les Énergies et l'énergie cinétique ; pas « énergique ». Énergie cinétique encore.";
  const o = occurrences(t, [normaliser("énergie"), normaliser("énergie cinétique")]);
  assert.deepEqual(o.map((x) => t.slice(x.debut, x.fin)), ["Énergies", "énergie cinétique", "Énergie cinétique"]);
});

test("reformule d'abord : notions de la note absentes du résumé", () => {
  const note = "# Modèle TCP/IP\nTexte\n**Handshake** en trois temps\nTTL := durée de vie d'un paquet\n## Contrôle de congestion";
  const notions = notionsDe(note);
  assert.deepEqual(notions, ["Modèle TCP/IP", "Handshake", "TTL", "Contrôle de congestion"]);
  const manque = absentesDuResume("TCP/IP a 4 couches. Le handshake ouvre la connexion. Il y a de la congestion contrôlée.", notions);
  assert.deepEqual(manque, ["TTL"]);
});

test("soulignable : 4 lettres ou sigle", () => {
  assert.deepEqual(["loi", "TCP", "Force", "air", "ADN"].map(soulignable), [false, true, true, false, true]);
});

import { IndexLexique } from "../dist/index.js";
test("index du lexique : incrémental, pas de soulignement dans la note qui définit, masques respectés", () => {
  const ix = new IndexLexique().maj([{ id: "a", texte: "Handshake := échange initial\nTTL := durée" }, { id: "b", texte: "Le handshake" }]);
  assert.deepEqual(ix.clesPour("a"), []);
  assert.deepEqual(ix.clesPour("b").sort(), ["handshake", "ttl"]);
  assert.deepEqual(ix.clesPour("b", new Set(["ttl"])), ["handshake"]);
  const avant = ix.tous;
  ix.maj([{ id: "a", texte: "Handshake := échange initial\nTTL := durée" }, { id: "b", texte: "Le handshake, encore" }]);
  assert.equal(ix.tous, avant, "rien recalculé : aucune définition n'a changé de note");
  const t = performance.now();
  const notes = Array.from({ length: 2000 }, (_, i) => ({ id: `n${i}`, texte: `Terme${i} := définition ${i}\n` + "texte ".repeat(200) }));
  ix.maj(notes); ix.tous;
  notes[5] = { ...notes[5], texte: notes[5].texte + " frappe" };
  const t2 = performance.now(); ix.maj(notes); ix.clesPour("n5");
  assert.ok(performance.now() - t2 < 50, `frappe : ${performance.now() - t2} ms`);
  assert.ok(t2 - t < 2000);
});
