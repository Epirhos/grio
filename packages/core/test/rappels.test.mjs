import { test } from "node:test";
import assert from "node:assert/strict";
import { planifierRappels, dansCalme, nonPlanifiee, idStable, OPTIONS_RAPPELS_DEFAUT } from "../dist/index.js";

// Heure locale de Paris (changements d'heure réels) via Intl.
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const local = (ms) => { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour}:${p.minute}` }; };
const instant = (date, heure) => {
  for (const off of [60, 120]) { const t = Date.parse(`${date}T${heure}:00Z`) - off * 60000; const l = local(t); if (l.date === date && l.heure === heure) return t; }
  return Date.parse(`${date}T${heure}:00Z`) - 60 * 60000;
};
const tache = (o) => ({ id: "t1", titre: "Rendre CER", etat: "a_faire", dependances: [], notionIds: [], assignees: [], ...o });
const ctx = (o) => ({ maintenant: instant("2027-01-11", "10:00"), instant, local, taches: [], creneaux: [], questionsAvant: () => 0, espaces: [{ id: "e1", nom: "Réseaux" }], seances: [], options: { ...OPTIONS_RAPPELS_DEFAUT }, ...o });
const iso = (d, h) => new Date(instant(d, h)).toISOString();

test("heures calmes qui passent minuit", () => {
  assert.ok(dansCalme("23:00", OPTIONS_RAPPELS_DEFAUT));
  assert.ok(dansCalme("06:59", OPTIONS_RAPPELS_DEFAUT));
  assert.ok(!dansCalme("07:30", OPTIONS_RAPPELS_DEFAUT));
  assert.ok(!dansCalme("20:59", OPTIONS_RAPPELS_DEFAUT));
});

test("échéance : la veille à 18 h, texte bienveillant", () => {
  const { rappels } = planifierRappels(ctx({ taches: [tache({ echeance: iso("2027-01-12", "18:00"), dureeEstimee: 120 })] }));
  assert.equal(rappels.length, 1);
  assert.deepEqual(local(rappels[0].quand), { date: "2027-01-11", heure: "18:00" });
  assert.equal(rappels[0].titre, "Demain 18 h : Rendre CER");
  assert.equal(rappels[0].corps, "2 h prévues, on les place ?");
  assert.equal(rappels[0].tacheId, "t1");
});

test("pas de rappel si le travail est planifié ; 3 h avant le jour même", () => {
  const t = tache({ echeance: iso("2027-01-11", "17:00"), dureeEstimee: 60 });
  const cr = { id: "c", titre: "Travail", type: "travail", sourceId: "manuel", tacheId: "t1", debut: iso("2027-01-11", "13:00"), fin: iso("2027-01-11", "14:00") };
  assert.equal(planifierRappels(ctx({ taches: [t], creneaux: [cr] })).rappels.length, 0);
  assert.ok(!nonPlanifiee(t, [cr]));
  const { rappels } = planifierRappels(ctx({ taches: [t] }));
  assert.equal(local(rappels[0].quand).heure, "14:00");
  assert.match(rappels[0].titre, /^Aujourd'hui 17 h/);
});

test("3 h avant tombant la nuit → la veille au soir, avant le calme", () => {
  const t = tache({ echeance: iso("2027-01-12", "08:00") });
  const { rappels } = planifierRappels(ctx({ maintenant: instant("2027-01-11", "19:00"), taches: [t] }));
  assert.deepEqual(local(rappels[0].quand), { date: "2027-01-11", heure: "20:30" });
});

test("avant le cours : 15 min avant, jamais pendant un autre créneau", () => {
  const cours = { id: "k", titre: "Réseaux", type: "cours", sourceId: "x", espaceId: "e1", debut: iso("2027-01-11", "14:00"), fin: iso("2027-01-11", "16:00") };
  const r = planifierRappels(ctx({ creneaux: [cours], questionsAvant: () => 3 })).rappels;
  assert.equal(local(r[0].quand).heure, "13:45");
  assert.equal(r[0].corps, "3 questions de la dernière fois, de mémoire ?");
  const avant = { ...cours, id: "k0", debut: iso("2027-01-11", "12:30"), fin: iso("2027-01-11", "13:55") };
  const r2 = planifierRappels(ctx({ creneaux: [avant, cours], questionsAvant: (e, t) => (t === Date.parse(cours.debut) ? 3 : 0) }));
  assert.equal(r2.rappels.length, 0);
  assert.equal(r2.ecartes[0].raison, "pendant_cours");
});

test("aucun rappel pendant une séance de focus", () => {
  const t = tache({ echeance: iso("2027-01-12", "18:00") });
  const s = { debut: instant("2027-01-11", "17:50"), fin: instant("2027-01-11", "18:15") };
  const r = planifierRappels(ctx({ taches: [t], seances: [s] }));
  assert.equal(r.rappels.length, 0);
  assert.equal(r.ecartes[0].raison, "seance");
});

test("budget : 2 par jour civil, priorités, un regroupement compte pour 1", () => {
  const ts = ["a", "b", "c"].map((id, i) => tache({ id, titre: `T${id}`, echeance: iso("2027-01-12", `1${i}:00`) }));
  const cours = { id: "k", titre: "Réseaux", type: "cours", sourceId: "x", espaceId: "e1", debut: iso("2027-01-11", "16:00"), fin: iso("2027-01-11", "17:00") };
  const { rappels, ecartes } = planifierRappels(ctx({ taches: ts, creneaux: [cours], questionsAvant: () => 2, options: { ...OPTIONS_RAPPELS_DEFAUT, matin: "07:45" } }));
  const lundi = rappels.filter((r) => local(r.quand).date === "2027-01-11");
  assert.equal(lundi.length, 2);
  // Les 3 échéances (veille 18 h) sont regroupées en une seule notification.
  const g = lundi.find((r) => r.sorte === "echeance");
  assert.match(g.titre, /\(\+2\)$/);
  assert.ok(lundi.some((r) => r.sorte === "cours"));
  assert.ok(!ecartes.some((e) => e.raison === "budget" && local(e.quand).date === "2027-01-11"));
});

test("le budget écarte le moins prioritaire", () => {
  const ts = ["a", "b"].map((id, i) => tache({ id, titre: `T${id}`, echeance: iso("2027-01-12", "18:00"), dureeEstimee: 60 + i }));
  ts[1].echeance = iso("2027-01-11", `${16}:00`);
  const cours = { id: "k", titre: "Réseaux", type: "cours", sourceId: "x", espaceId: "e1", debut: iso("2027-01-11", "11:00"), fin: iso("2027-01-11", "12:00") };
  const { rappels, ecartes } = planifierRappels(ctx({ taches: ts, creneaux: [cours], questionsAvant: () => 1 }));
  assert.deepEqual(rappels.filter((r) => local(r.quand).date === "2027-01-11").map((r) => r.sorte), ["echeance", "echeance"]);
  assert.equal(ecartes.find((e) => e.raison === "budget")?.sorte, "cours");
});

test("changement d'heure (passage à l'heure d'été) : 18 h reste 18 h", () => {
  const t = tache({ echeance: iso("2027-03-29", "09:00") });
  const { rappels } = planifierRappels(ctx({ maintenant: instant("2027-03-28", "01:00"), taches: [t] }));
  assert.deepEqual(local(rappels[0].quand), { date: "2027-03-28", heure: "18:00" });
});

test("identifiants stables, horizon de 36 h", () => {
  assert.equal(idStable("x"), idStable("x"));
  assert.ok(idStable("x") > 0 && idStable("x") < 2 ** 31);
  const loin = tache({ echeance: iso("2027-01-20", "18:00") });
  assert.equal(planifierRappels(ctx({ taches: [loin] })).rappels.length, 0);
});
