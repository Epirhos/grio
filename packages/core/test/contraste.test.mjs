// Lisibilité des jetons (J37, ADR 0034) : chaque texte sur chaque fond, survol, sélection et teintes de cours compris.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contraste } from "../dist/index.js";

const css = readFileSync(new URL("../../ui/src/tokens.css", import.meta.url), "utf8");
const bloc = (sel) => new RegExp(`${sel}\\s*\\{([^}]*)\\}`).exec(css)[1];
const vars = (b) => Object.fromEntries([...b.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const racine = vars(bloc(":root"));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const sur = (c, fond, a) => hex(c.map((v, i) => v * a + rgb(fond)[i] * (1 - a)));
const rgba = (s, fond) => { const m = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(s); return sur([+m[1], +m[2], +m[3]], fond, +m[4]); };
const sujets = Object.entries(racine).filter(([k]) => k.startsWith("subject-")).map(([, v]) => v);

for (const nom of ["light", "dark"]) {
  const t = vars(bloc(`\\[data-theme="${nom}"\\]`));
  const tint = parseFloat(t.tint) / 100;
  const fonds = { bg: t.bg, surface: t.surface, survol: rgba(t.hover, t.bg), selection: rgba(t.selected, t.bg) };
  test(`textes ≥ 4,5:1 sur tous les fonds, thème ${nom}`, () => {
    for (const [nf, f] of Object.entries(fonds)) for (const tx of ["text", "text-2", "text-3", "accent"]) {
      const r = contraste(t[tx], f);
      assert.ok(r >= 4.5, `${tx} sur ${nf} : ${r.toFixed(2)}:1`);
    }
    for (const s of sujets) for (const tx of ["text", "text-2", "text-3"]) {
      const f = sur(rgb(s), t.bg, tint), r = contraste(t[tx], f);
      assert.ok(r >= 4.5, `${tx} sur teinte ${s} : ${r.toFixed(2)}:1`);
    }
    assert.ok(contraste(t.text, t.bg) >= 7, "texte courant ≥ 7:1 (AAA)");
    assert.ok(contraste(t["on-accent"], t.accent) >= 4.5, "texte sur bouton principal");
    for (const f of Object.values(fonds)) assert.ok(contraste(t.accent, f) >= 3, "focus et soulignement ≥ 3:1");
  });
}
