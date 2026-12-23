import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync, inflateSync, inflateRawSync } from "node:zlib";
import { docxEnMarkdown, importerFichier, lireCMap, markdownImporte, zip } from "../dist/index.js";

const inflater = async (o, f) => new Uint8Array(f === "deflate" ? inflateSync(o) : inflateRawSync(o));
const enc = (s) => new TextEncoder().encode(s);

test("Markdown d'ailleurs : entête retirée, titre lu", () => {
  const r = markdownImporte("---\ntags: [a]\n---\n# Les ondes\n\nPériode et fréquence.", "x.md");
  assert.equal(r.titre, "Les ondes");
  assert.equal(r.texte, "Période et fréquence.\n");
});

test("Word : titres, listes, gras, tableau", async () => {
  const xml = `<w:document><w:body>
    <w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Révolution</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Causes</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Crise</w:t></w:r><w:r><w:t xml:space="preserve"> financière &amp; sociale</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Dette</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Disette</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Date</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Fait</w:t></w:r></w:p></w:tc></w:tr>
    <w:tr><w:tc><w:p><w:r><w:t>1789</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>États généraux</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
  </w:body></w:document>`;
  const md = docxEnMarkdown(xml);
  assert.match(md, /^# Révolution\n\n## Causes\n\n\*\*Crise\*\* financière & sociale\n\n- Dette\n- Disette\n\n\| Date \| Fait \|/);
  const r = await importerFichier("cours.docx", zip([{ nom: "word/document.xml", contenu: xml }]), inflater);
  assert.equal(r.titre, "Révolution");
});

test("PDF : flux compressé, police simple et police avec ToUnicode", async () => {
  const cmap = "begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0003> <0020> <0024> <0041> endbfchar 1 beginbfrange <0044> <0046> <0061> endbfrange endcmap";
  const contenu = "BT /F1 12 Tf 72 700 Td (Chapitre 1 : les ondes) Tj 0 -14 Td (P\\351riode et fr\\351quence.) Tj ET BT /F2 12 Tf 72 600 Td <00240003004400450046> Tj ET";
  const z = deflateSync(Buffer.from(contenu, "latin1"));
  const parties = [
    "%PDF-1.4\n",
    "1 0 obj << /Type /Page /Resources << /Font << /F1 2 0 R /F2 4 0 R >> >> /Contents 3 0 R >> endobj\n",
    "2 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    `3 0 obj << /Length ${z.length} /Filter /FlateDecode >> stream\n`, z, "\nendstream endobj\n",
    "4 0 obj << /Type /Font /Subtype /Type0 /ToUnicode 5 0 R >> endobj\n",
    `5 0 obj << /Length ${cmap.length} >> stream\n${cmap}\nendstream endobj\n%%EOF`,
  ];
  const o = Buffer.concat(parties.map((p) => (typeof p === "string" ? Buffer.from(p, "latin1") : p)));
  const r = await importerFichier("Ondes.pdf", new Uint8Array(o), inflater);
  assert.equal(r.titre, "Ondes");
  assert.match(r.texte, /Chapitre 1 : les ondes\nPériode et fréquence\./);
  assert.match(r.texte, /A abc/);
  assert.equal(lireCMap(cmap).octets, 2);
});

test("PDF sans texte : on le dit, rien n'est inventé", async () => {
  const r = await importerFichier("scan.pdf", enc("%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF"), inflater);
  assert.equal(r.texte, "");
  assert.ok(r.avertissement);
  await assert.rejects(importerFichier("x.exe", enc("MZ"), inflater));
});

test("CSV d'Excel (point-virgule, guillemets, Windows-1252) → tableau Markdown", async () => {
  const { lireCsv, csvImporte } = await import("../dist/index.js");
  assert.deepEqual(lireCsv('a,b\n"x, y","il dit ""oui"""\n'), [["a", "b"], ["x, y", 'il dit "oui"']]);
  // « Élève;Note » en Windows-1252 : É = 0xC9.
  const octets = new Uint8Array([0xc9, 0x6c, 0xe8, 0x76, 0x65, 0x3b, 0x4e, 0x6f, 0x74, 0x65, 0x0d, 0x0a, 0x41, 0x3b, 0x31, 0x32, 0x7c, 0x33, 0x0d, 0x0a]);
  const r = csvImporte(octets, "notes_classe.csv");
  assert.equal(r.titre, "notes classe");
  assert.equal(r.texte, "| Élève | Note |\n| --- | --- |\n| A | 12\\|3 |\n");
});
