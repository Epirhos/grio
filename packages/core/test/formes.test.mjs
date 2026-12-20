import { test } from "node:test";
import assert from "node:assert/strict";
import { reconnaitreForme, suiviMaintien } from "../dist/index.js";

// Bruit déterministe : la main tremble un peu.
let g = 7; const bruit = (a) => { g = (g * 9301 + 49297) % 233280; return (g / 233280 - 0.5) * 2 * a; };
const pt = (x, y, a = 2) => ({ x: x + bruit(a), y: y + bruit(a), p: 0.5 });
const segment = (a, b, n = 20) => Array.from({ length: n }, (_, i) => pt(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n));

test("trait à main levée → trait droit", () => {
  const r = reconnaitreForme([...segment([10, 10], [210, 60], 40), pt(210, 60)]);
  assert.equal(r?.forme, "trait");
  assert.ok(Math.abs(r.points[0].x - r.points[0].x) < 1e-9 && r.points.length > 2);
});

test("cercle tremblé → cercle ; ovale → ellipse", () => {
  const cercle = Array.from({ length: 61 }, (_, i) => { const t = i / 60 * Math.PI * 2; return pt(100 + 50 * Math.cos(t), 100 + 50 * Math.sin(t), 3); });
  assert.equal(reconnaitreForme(cercle)?.forme, "cercle");
  const ovale = Array.from({ length: 61 }, (_, i) => { const t = i / 60 * Math.PI * 2; return pt(100 + 90 * Math.cos(t), 100 + 40 * Math.sin(t), 3); });
  assert.equal(reconnaitreForme(ovale)?.forme, "ellipse");
});

test("rectangle et triangle", () => {
  const rect = [...segment([0, 0], [200, 0]), ...segment([200, 0], [200, 100]), ...segment([200, 100], [0, 100]), ...segment([0, 100], [0, 0]), pt(0, 2)];
  const r = reconnaitreForme(rect);
  assert.equal(r?.forme, "rectangle");
  const tri = [...segment([0, 100], [100, 0]), ...segment([100, 0], [200, 100]), ...segment([200, 100], [0, 100]), pt(2, 100)];
  assert.equal(reconnaitreForme(tri)?.forme, "triangle");
});

test("ligne brisée ouverte ; gribouillis ignoré", () => {
  const l = [...segment([0, 0], [100, 80]), ...segment([100, 80], [200, 0]), pt(200, 0)];
  assert.equal(reconnaitreForme(l)?.forme, "ligne");
  const gribouillis = Array.from({ length: 80 }, (_, i) => pt(i * 3, Math.sin(i * 0.9) * 40 + Math.cos(i * 0.37) * 25, 0));
  assert.equal(reconnaitreForme(gribouillis), null);
  assert.equal(reconnaitreForme([pt(0, 0), pt(3, 3), pt(5, 4), pt(6, 6)]), null, "trop petit");
});

test("maintien : 400 ms immobile, un petit tremblement ne relance pas", () => {
  const m = suiviMaintien();
  m.bouger(0, 0, 0); m.bouger(3, 2, 200);
  assert.equal(m.pret(390), false);
  assert.equal(m.pret(400), true);
  m.bouger(30, 0, 450);
  assert.equal(m.pret(800), false);
  assert.equal(m.pret(850), true);
});
