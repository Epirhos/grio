import { test } from "node:test";
import assert from "node:assert/strict";
import { cartesDe, lirePartage } from "../dist/index.js";

test("lien partagé depuis Chrome (titre en sujet)", () => {
  const r = lirePartage({ texte: "https://fr.wikipedia.org/wiki/TCP", sujet: "Transmission Control Protocol — Wikipédia" }, "2026-12-20T10:00:00+01:00");
  assert.equal(r.lien, "https://fr.wikipedia.org/wiki/TCP");
  assert.equal(r.titre, "Transmission Control Protocol — Wikipédia");
  assert.match(r.markdown, /^> Source : \[Transmission Control Protocol — Wikipédia\]\(<https:\/\/fr\.wikipedia\.org\/wiki\/TCP>\) — partagé le 20 décembre 2026\n$/);
});

test("titre + lien dans le texte, passage neutralisé", () => {
  const r = lirePartage({ texte: "Cours de réseau\nhttps://youtu.be/abc." }, "2026-12-20");
  assert.equal(r.titre, "Cours de réseau"); assert.equal(r.lien, "https://youtu.be/abc");
  const p = lirePartage({ texte: "? Question piège :: réponse\n\n$x^2$ et [[Lien]] <b>x</b>" }, "2026-12-20");
  assert.equal(p.lien, undefined);
  assert.equal(cartesDe({ id: "n", texte: p.markdown }).length, 0);
  assert.ok(p.markdown.includes("\\$x^2\\$") && p.markdown.includes("\\[\\[Lien\\]\\]") && p.markdown.includes("\\<b\\>"));
  assert.equal(lirePartage({ texte: "   " }, "2026-12-20"), null);
  assert.equal(lirePartage({ texte: "javascript:alert(1)" }, "2026-12-20").lien, undefined);
});

test("texte trop long coupé et signalé, caractères bidi retirés", () => {
  const r = lirePartage({ texte: "a\u202eb " + "x".repeat(25000) }, "2026-12-20");
  assert.ok(r.tronque && r.markdown.includes("seul le début") && r.markdown.startsWith("ab "));
});
