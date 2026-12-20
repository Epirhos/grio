import { test } from "node:test";
import assert from "node:assert/strict";
import { versEtape, etapeSuivante, rangsParCompte, jourDuRepere, publieesDans, lienPublication, publicationValide, bilanSemaine } from "../dist/index.js";

const p = (id, extra = {}) => ({ id, espaceId: "a", titre: `P${id}`, etape: "idee", creeLe: "2026-12-14T10:00:00Z", ...extra });

test("étapes : sauter, date de publication posée puis retirée", () => {
  const x = versEtape(p("1"), "publiee", "2026-12-16T18:00:00Z");
  assert.equal(x.publieeLe, "2026-12-16T18:00:00Z");
  assert.equal(versEtape(x, "prete", "2026-12-17T00:00:00Z").publieeLe, undefined);
  assert.equal(etapeSuivante("prete"), "publiee");
  assert.equal(etapeSuivante("publiee"), null);
});

test("rangs par compte, sans compte en dernier", () => {
  const r = rangsParCompte([p("1"), p("2", { compte: "TikTok" }), p("3", { compte: "Insta asso" }), p("4", { compte: " TikTok " })]);
  assert.deepEqual(r.map((x) => [x.compte, x.publications.map((y) => y.id)]), [["TikTok", ["2", "4"]], ["Insta asso", ["3"]], [null, ["1"]]]);
});

test("repère, compte de la semaine, lien inerte, validation", () => {
  const jl = (i) => i.slice(0, 10);
  assert.equal(jourDuRepere(p("1", { prevueLe: "2026-12-18" }), jl), "2026-12-18");
  assert.equal(jourDuRepere(p("1", { etape: "publiee", prevueLe: "2026-12-18", publieeLe: "2026-12-17T09:00:00Z" }), jl), "2026-12-17");
  assert.equal(jourDuRepere(p("1"), jl), null);
  const pubs = [p("1", { etape: "publiee", publieeLe: "2026-12-15T09:00:00Z" }), p("2", { etape: "publiee", publieeLe: "2026-12-01T09:00:00Z" }), p("3", { etape: "prete" })];
  assert.equal(publieesDans(pubs, "a", (i) => i >= "2026-12-14"), 1);
  assert.equal(lienPublication("javascript:alert(1)"), undefined);
  assert.equal(lienPublication("file:///C:/x"), undefined);
  assert.equal(lienPublication(" https://youtu.be/abc "), "https://youtu.be/abc");
  assert.ok(publicationValide(p("1", { compte: "Insta", type: "video", prevueLe: "2026-12-18", lien: "https://youtu.be/abc" })));
  assert.ok(!publicationValide(p("1", { etape: "virale" })));
  assert.ok(!publicationValide(p("1", { lien: "javascript:alert(1)" })));
});

test("objectif en publications dans la revue", () => {
  const b = bilanSemaine({ lundi: "2026-12-14", maintenant: "2026-12-20T17:00:00+01:00", taches: [], creneaux: [], notes: [], revisions: [],
    publications: [p("1", { etape: "publiee", publieeLe: "2026-12-15T09:00:00+01:00" }), p("2", { etape: "prete" })],
    espaces: [{ id: "a", nom: "Chaîne", type: "activite", publications: true, objectif: { unite: "publications", valeur: 2 } }], jourLocal: (i) => i.slice(0, 10), nouvelId: () => "x" });
  assert.deepEqual(b.objectifs.map((o) => [o.fait, o.objectif]), [[1, 2]]);
});
