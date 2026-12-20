import { test } from "node:test";
import assert from "node:assert/strict";
import { sourcesDeNote, siteValide, adresseWeb, citation, citationLongue, referenceApa, extraitValide, lienPassage, motCle, recherche } from "../dist/index.js";

test("adresses", () => {
  assert.equal(adresseWeb("fr.wikipedia.org/wiki/TCP"), "https://fr.wikipedia.org/wiki/TCP");
  assert.equal(adresseWeb("http://exemple.fr"), "http://exemple.fr/");
  for (const x of ["tcp ip", "javascript:alert(1)", "file:///c:/x", "data:text/html,x", "bonjour", "https://a:b@x.fr", "intranet/x", "3.14"])
    assert.equal(adresseWeb(x), null, x);
});

test("mots-clés et recherche", () => {
  assert.equal(motCle("wiki modèle OSI")?.url, "https://fr.wikipedia.org/w/index.php?search=mod%C3%A8le%20OSI");
  assert.equal(motCle("Def oronyme")?.nom, "CNRTL (définition)");
  assert.equal(motCle("wiki"), null);
  assert.equal(motCle("cours de maths"), null);
  assert.equal(recherche("a&b", "duckduckgo"), "https://duckduckgo.com/?q=a%26b");
});

test("extrait de page : nettoyé et borné", () => {
  assert.equal(extraitValide({ texte: "x", url: "javascript:1" }), null);
  const e = extraitValide({ texte: "a".repeat(9000), url: "https://x.fr/p", titre: 3, date: "2024-03-05T10:00:00Z", auteur: "  Ada   L. " });
  assert.equal(e.texte.length, 1500);
  assert.equal(e.titre, undefined);
  assert.equal(e.date, "2024-03-05");
  assert.equal(e.auteur, "Ada L.");
});

test("lien vers le passage", () => {
  assert.equal(lienPassage("https://x.fr/p#h", "le protocole TCP"), "https://x.fr/p#:~:text=le%20protocole%20TCP");
  assert.equal(lienPassage("https://x.fr/p", "un deux trois quatre cinq six sept huit neuf-dix"),
    "https://x.fr/p#:~:text=un%20deux%20trois%20quatre,six%20sept%20huit%20neuf%2Ddix");
});

test("citation Markdown", () => {
  const md = citation({ texte: "TCP garantit l'ordre.\n# pas un titre\nCoût : 5 $", url: "https://x.fr/tcp", titre: "TCP [résumé]", auteur: "Ada", site: "Réseaux", date: "2024-03-05" }, "2026-12-20");
  assert.equal(md, "> TCP garantit l'ordre.\n> \\# pas un titre\n> Coût : 5 \\$\n>\n> — [TCP \\[résumé\\]](https://x.fr/tcp#:~:text=TCP%20garantit%20l'ordre.%20%23,Co%C3%BBt%20%3A%205%20%24), Ada, Réseaux, 5 mars 2024, consulté le 20 déc. 2026\n");
});

test("format APA et citation longue", () => {
  assert.equal(referenceApa({ texte: "x", url: "https://x.fr/tcp", titre: "TCP", auteur: "Lovelace, A.", site: "Réseaux", date: "2024-03-05" }),
    "Lovelace, A. (2024, 5 mars). *TCP*. Réseaux. <https://x.fr/tcp>");
  assert.equal(referenceApa({ texte: "x", url: "https://x.fr/tcp" }), "*x.fr*. (s.d.). <https://x.fr/tcp>");
  assert.ok(citationLongue("a".repeat(601)));
  assert.ok(!citationLongue("a".repeat(600)));
});

test("sources d'une note et sites épinglés", () => {
  const e = { texte: "TCP garantit l'ordre.", url: "https://x.fr/tcp", titre: "TCP [résumé]", date: "2024-03-05" };
  const md = "# Note\n\n" + citation(e, "2026-12-20") + "\n" + citation({ ...e, texte: "autre" }, "2026-12-20") + "\n" + citation({ ...e, url: "https://y.fr/" , titre: "Y"}, "2026-12-20", "apa");
  assert.deepEqual(sourcesDeNote(md), [{ titre: "TCP [résumé]", url: "https://x.fr/tcp" }, { titre: "Y", url: "https://y.fr/" }]);
  // Après passage dans l'éditeur, <url> devient [url](url).
  const apa = "> — *User Datagram Protocol*. (s.d.). Wikipédia. [https://fr.wikipedia.org/wiki/UDP](https://fr.wikipedia.org/wiki/UDP) [Voir le passage](https://fr.wikipedia.org/wiki/UDP#:~:text=x)";
  assert.deepEqual(sourcesDeNote(apa), [{ titre: "User Datagram Protocol", url: "https://fr.wikipedia.org/wiki/UDP" }]);
  assert.ok(siteValide({ id: "a", titre: "ENT", url: "https://ent.fr/" }));
  assert.ok(!siteValide({ id: "a", titre: "x", url: "javascript:alert(1)" }));
});
