import { test } from "node:test";
import assert from "node:assert/strict";
import { cartesDe, neutraliser, pageEnMarkdown } from "../dist/index.js";

const page = {
  titre: "Le protocole TCP", url: "https://fr.wikipedia.org/wiki/TCP", site: "Wikipédia", date: "2024-03-01",
  blocs: [
    { t: "h1", x: "Le protocole TCP" }, { t: "p", x: "TCP est   fiable." },
    { t: "p", x: "? Une question piégée :: réponse" }, { t: "p", x: "Coût : $5 et $x^2$ [[Note]] ==surligné== <b>gras</b>" },
    { t: "li", x: "SYN" }, { t: "li", x: "ACK" }, { t: "ol", x: "un" }, { t: "ol", x: "deux" }, { t: "code", x: "int main() {}" },
    { t: "script", x: "alert(1)" },
  ],
};

test("page → Markdown neutre : aucune carte, formule, lien de note ni HTML", () => {
  const { titre, markdown } = pageEnMarkdown(page, "2026-12-20T10:00:00+01:00");
  assert.equal(titre, "Le protocole TCP");
  assert.match(markdown, /^> Source : \[Le protocole TCP\]\(<https:\/\/fr\.wikipedia\.org\/wiki\/TCP>\) · Wikipédia · publié le 1 mars 2024 — gardée le 20 décembre 2026/);
  assert.equal(cartesDe({ id: "n", texte: markdown }).length, 0);
  assert.ok(markdown.includes("\\$5") && markdown.includes("\\[\\[Note\\]\\]") && markdown.includes("\\=\\=") && markdown.includes("\\<b\\>"));
  assert.ok(markdown.includes("- SYN\n- ACK\n1. un\n2. deux"));
  assert.ok(!markdown.includes("alert"));
});

test("bornes et adresse refusée", () => {
  const long = { ...page, url: "javascript:alert(1)", blocs: Array.from({ length: 3000 }, (_, i) => ({ t: "p", x: `bloc ${i} ${"x".repeat(60)}` })) };
  const r = pageEnMarkdown(long, "2026-12-20");
  assert.ok(r.tronquee && r.markdown.length < 120_000 && r.markdown.includes("adresse inconnue"));
  assert.equal(neutraliser("1. faux"), "\\1. faux");
  assert.equal(neutraliser("a\u202eb\u200bc"), "abc");
  assert.equal(neutraliser("? question"), "_?_ question");
  assert.ok(neutraliser("- tiret").startsWith("\\-"));
});

import { fichierVersNote, noteVersFichier } from "../dist/index.js";
test("adresse d'origine gardée dans l'en-tête, http(s) seulement", () => {
  const f = noteVersFichier({ id: "p1", titre: "TCP", texte: "x", modifieLe: "2026-12-20T10:00:00Z", privee: true, sourceWeb: "https://fr.wikipedia.org/wiki/TCP" });
  assert.match(f, /source: "https:\/\/fr\.wikipedia\.org\/wiki\/TCP"/);
  assert.equal(fichierVersNote(f, "p1").sourceWeb, "https://fr.wikipedia.org/wiki/TCP");
  assert.equal(fichierVersNote(f.replace("https://fr.wikipedia.org/wiki/TCP", "javascript:alert(1)"), "p1").sourceWeb, undefined);
});
