import { test } from "node:test";
import assert from "node:assert/strict";
import { creneauAEchauffer, questionsEchauffement, rappelPredit } from "../dist/index.js";

const T = Date.parse("2026-12-21T10:00:00+01:00");
const cr = (id, debut, espaceId = "maths") => ({ id, debut, espaceId });

test("fenêtre : 10 min avant à 5 min après, cours seulement, hors écartés", () => {
  const cs = [cr("a", "2026-12-21T10:08:00+01:00"), cr("b", "2026-12-21T10:30:00+01:00"), cr("c", "2026-12-21T10:02:00+01:00", "basket")];
  const estCours = (e) => e === "maths";
  assert.equal(creneauAEchauffer(cs, estCours, T)?.id, "a");
  assert.equal(creneauAEchauffer(cs, estCours, T, new Set(["a"])), undefined);
  assert.equal(creneauAEchauffer([cr("d", "2026-12-21T09:54:00+01:00")], estCours, T), undefined);
  assert.equal(creneauAEchauffer([cr("d", "2026-12-21T09:56:00+01:00")], estCours, T)?.id, "d");
});

test("choix : dernière séance d'abord, puis les plus fragiles, 3 au plus", () => {
  const cartes = [
    { id: "1", noteId: "vieille", espaceId: "maths" }, { id: "2", noteId: "vieille", espaceId: "maths" },
    { id: "3", noteId: "recente", espaceId: "maths" }, { id: "4", noteId: "vieille", espaceId: "maths" },
    { id: "5", noteId: "recente", espaceId: "physique" },
  ];
  const mod = (n) => (n === "recente" ? "2026-12-19T10:00:00+01:00" : "2026-10-01T10:00:00+01:00");
  const etats = {
    "1": { stabilite: 100, difficulte: 5, derniere: "2026-12-20T10:00:00+01:00", echeance: "", revisions: 3, oublis: 0 },
    "2": { stabilite: 1, difficulte: 5, derniere: "2026-12-01T10:00:00+01:00", echeance: "", revisions: 3, oublis: 1 },
  };
  assert.deepEqual(questionsEchauffement(cartes, "maths", mod, etats, T).map((c) => c.id), ["3", "2", "4"]);
  assert.equal(rappelPredit(undefined, T), 0.5);
});
