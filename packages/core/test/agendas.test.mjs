import { test } from "node:test";
import assert from "node:assert/strict";
import { agendasDe, chevauchementsSignales, filtrerParAgendas, plusieursAgendas, agendaValide } from "../dist/index.js";

const c = (id, sourceId, d, f) => ({ id, sourceId, type: "cours", titre: id, debut: `2026-12-21T${d}:00+01:00`, fin: `2026-12-21T${f}:00+01:00` });
const cr = [c("a", "manuel", "08", "09"), c("b", "abo-1", "08", "10"), c("c", "abo-1", "08", "10"), c("d", "ics:club-de-foot", "18", "19"), c("e", "manuel", "08", "08:30".slice(0, 2))];

test("agendas présents, noms et couleurs distinctes", () => {
  const a = agendasDe(cr, [{ id: "abo-1", nom: "École" }], [{ id: "ics:club-de-foot", nom: "Club", couleur: "teal" }]);
  assert.deepEqual(a.map((x) => [x.id, x.nom, x.nb]), [["manuel", "Mes créneaux", 2], ["abo-1", "École", 2], ["ics:club-de-foot", "Club", 1]]);
  assert.equal(new Set(a.map((x) => x.couleur)).size, 3);
  assert.ok(!a.slice(0, 2).some((x) => x.couleur === "teal"));
  assert.ok(plusieursAgendas(a));
  assert.ok(!plusieursAgendas(agendasDe([c("x", "manuel", "08", "09")], [], [])));
});

test("filtre et chevauchements entre agendas seulement", () => {
  assert.deepEqual(filtrerParAgendas(cr, new Set(["abo-1"])).map((x) => x.id), ["a", "d", "e"]);
  const s = chevauchementsSignales([c("a", "manuel", "08", "09"), c("b", "abo-1", "08", "10"), c("c", "abo-1", "08", "10")]);
  assert.deepEqual([...s].sort(), ["a", "b", "c"]);
  assert.equal(chevauchementsSignales([c("b", "abo-1", "08", "10"), c("c", "abo-1", "08", "10")]).size, 0);
  assert.equal(chevauchementsSignales([c("a", "manuel", "08", "10"), c("z", "manuel", "09", "11")]).size, 2);
  assert.ok(agendaValide({ id: "abo-1", nom: "École", couleur: "teal" }) && !agendaValide({ id: "x", nom: "y", couleur: "#f00" }));
});
