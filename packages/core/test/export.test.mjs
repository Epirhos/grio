import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encoder, markdownPortable, masquerReponses, nomFichierSur, zip, crc32 } from "../dist/index.js";

const bloc = encoder({ version: 1, id: "b1", hauteur: 200, papier: "seyes", legende: "Schéma <TCP>", effaces: [],
  traits: [{ id: "t1", outil: "stylo", couleur: "ink", e: 2, points: [{ x: 10, y: 10, p: 0.5 }, { x: 50, y: 40, p: 0.6 }] }] });

test("markdown portable : liens, encre, front matter", () => {
  const texte = `---\nid: n1\n---\n# TCP\n\nVoir [[n2|UDP]] et [[Inconnue]].\n\n\`\`\`grio-encre\n${bloc}\n\`\`\`\n`;
  const titres = { n2: "UDP" };
  const a = markdownPortable(texte, { titreDe: (c) => titres[c], encre: "mention", questions: "garder" });
  assert.equal(a.markdown, "# TCP\n\nVoir UDP et Inconnue.\n\n*[dessin : Schéma <TCP>]*\n");
  const b = markdownPortable(texte, { titreDe: (c) => titres[c], fichierDe: (c) => (c === "n2" ? "UDP et ports.md" : undefined), encre: "svg", couleur: () => "#1a1a1a", prefixeImages: "tcp-", questions: "garder" });
  assert.match(b.markdown, /\[UDP\]\(UDP%20et%20ports\.md\)/);
  assert.match(b.markdown, /!\[Schéma <TCP>\]\(images\/tcp-dessin-1\.svg\)/);
  assert.equal(b.images.length, 1);
  assert.match(b.images[0].svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1000 200"/);
  assert.match(b.images[0].svg, /<title>Schéma &#60;TCP&#62;<\/title>/);
  assert.ok(!b.images[0].svg.includes("var("));
});

test("masquer les réponses pour s'entraîner sur papier", () => {
  const t = "? Couche 4 :: Transport\n\n? Rôle de TCP\nFiabilité\net ordre\n\nSuite du cours\n? Formule :: $a::b$ et c";
  const m = masquerReponses(t);
  assert.equal(m.texte, "? Couche 4 :: …………\n\n? Rôle de TCP\n…………\n\nSuite du cours\n? Formule :: …………");
  assert.deepEqual(m.corrige, [{ question: "Couche 4", reponse: "Transport" }, { question: "Rôle de TCP", reponse: "Fiabilité\net ordre" }, { question: "Formule", reponse: "$a::b$ et c" }]);
  const p = markdownPortable(t, { titreDe: () => undefined, encre: "mention", questions: "masquer_reponses" });
  assert.match(p.markdown, /\n## Corrigé\n\n1\. Couche 4 — Transport\n2\. Rôle de TCP — Fiabilité et ordre\n3\. Formule — \$a::b\$ et c\n$/);
});

test("noms de fichiers sûrs et uniques", () => {
  const pris = new Set();
  assert.equal(nomFichierSur('TCP/IP : "bases"?', "md", pris), "TCP IP bases.md");
  assert.equal(nomFichierSur("TCP/IP : bases", "md", pris), "TCP IP bases (2).md");
  assert.equal(nomFichierSur("CON", "md"), "CON (note).md");
  assert.equal(nomFichierSur("  ...  ", "md"), "Note.md");
});

test("zip lisible par un outil standard", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const z = zip([{ nom: "Réseaux/TCP.md", contenu: "# TCP\n" }, { nom: "Réseaux/images/x.svg", contenu: "<svg/>" }, { nom: "../evil.md", contenu: "x" }]);
  const d = mkdtempSync(join(tmpdir(), "grio-zip-"));
  try {
    writeFileSync(join(d, "a.zip"), z);
    const py = "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(sorted(z.namelist()));print(z.read('Réseaux/TCP.md').decode())";
    const out = execFileSync("python", ["-c", py, join(d, "a.zip")], { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    assert.match(out, /^None/);
    assert.match(out, /_\/evil\.md/);
    assert.match(out, /'Réseaux\/TCP\.md'/);
    assert.match(out, /# TCP/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
