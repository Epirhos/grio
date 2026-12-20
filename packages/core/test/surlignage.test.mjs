import { test } from "node:test";
import assert from "node:assert/strict";
import { phraseAutour, texteATrous, surlignagesDe } from "../dist/index.js";

const t = "Le cours commence. TCP garantit la livraison ordonnée des segments. UDP non.";
const pos = (s) => [t.indexOf(s), t.indexOf(s) + s.length];

test("texte à trous : la phrase seule, le surligné en réponse", () => {
  const [d, f] = pos("livraison ordonnée");
  assert.equal(texteATrous(t, d, f), "? TCP garantit la …… des segments. :: livraison ordonnée");
});

test("phrase trop longue : fenêtre coupée aux espaces, avec points de suspension", () => {
  const long = `Intro. ${"mot ".repeat(80)}CLÉ ${"fin ".repeat(80)}.`;
  const d = long.indexOf("CLÉ");
  const q = texteATrous(long, d, d + 3);
  assert.ok(q.startsWith("? … mot"));
  assert.ok(q.includes("…… fin"));
  assert.ok(q.length < 240);
});

test("refus : vide, ou trou qui mange la phrase (> 60 %)", () => {
  assert.equal(texteATrous(t, 3, 3), null);
  const [d, f] = pos("TCP garantit la livraison ordonnée des");
  assert.equal(texteATrous(t, d, f), null);
});

test("nettoyage : une ligne, pas de « :: », pas de « ? » en tête", () => {
  const x = "? Le port :: 80\nsert au web. Fin.";
  const d = x.indexOf("80");
  const q = texteATrous(x, d, d + 2);
  assert.ok(!q.slice(2).includes("::") || q.split("::").length === 2);
  assert.ok(!q.includes("\n"));
  assert.ok(q.startsWith("? Le port"));
});

test("surlignages d'un Markdown, hors code", () => {
  assert.deepEqual(surlignagesDe("Un ==mot clé== et ==a=b==.\n```\n==pas==\n```"), ["mot clé", "a=b"]);
  assert.equal(phraseAutour(t, ...pos("UDP")).de, t.indexOf("UDP"));
});
