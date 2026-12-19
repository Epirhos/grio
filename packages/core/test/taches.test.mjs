import { test } from "node:test";
import assert from "node:assert/strict";
import { avancement, bloquantes, creeraitCycle, descendants, finEstimee, groupeDe, laisserTomber, niveau, pasAvant, peutRattacher, placerTache, racine, supprimerTache } from "../dist/index.js";

const T = (id, extra = {}) => ({ id, titre: id, dependances: [], etat: "a_faire", notionIds: [], assignees: [], ...extra });
const taches = [
  T("cer", { echeance: "2027-01-14T18:00:00+01:00" }),
  T("plan", { parentId: "cer", etat: "fait" }),
  T("redac", { parentId: "cer" }),
  T("intro", { parentId: "redac", etat: "fait" }),
  T("concl", { parentId: "redac" }),
  T("vieux", { parentId: "cer", etat: "abandonne" }),
  T("oral", { dependances: ["cer"] }),
];

test("arbre : descendants, racine, avancement sur les feuilles (abandonnées exclues)", () => {
  assert.deepEqual(descendants(taches, "cer").map((t) => t.id).sort(), ["concl", "intro", "plan", "redac", "vieux"]);
  assert.equal(racine(taches, "concl").id, "cer");
  assert.deepEqual(avancement(taches, "cer"), { faites: 2, total: 3 });
  assert.equal(avancement(taches, "oral"), null);
});

test("dépendances : bloquée tant que pas faite, boucles refusées", () => {
  assert.deepEqual(bloquantes(taches, taches[6]).map((t) => t.id), ["cer"]);
  assert.equal(creeraitCycle(taches, "cer", "oral"), true);
  assert.equal(creeraitCycle(taches, "oral", "plan"), false);
  assert.equal(creeraitCycle(taches, "cer", "cer"), true);
  assert.equal(peutRattacher(taches, "cer", "concl"), false);
  assert.equal(peutRattacher(taches, "oral", "redac"), true);
});

test("groupes par échéance, sans rouge : passée, semaine, plus tard, sans, faite", () => {
  const m = "2027-01-11T09:00:00+01:00", f = "2027-01-17T23:59:00+01:00";
  assert.equal(groupeDe(taches[0], m, f), "semaine");
  assert.equal(groupeDe(T("x", { echeance: "2027-01-10T18:00:00+01:00" }), m, f), "passee");
  assert.equal(groupeDe(T("x", { echeance: "2027-02-10T18:00:00+01:00" }), m, f), "plus_tard");
  assert.equal(groupeDe(T("x"), m, f), "sans_echeance");
  assert.equal(groupeDe(T("x", { etat: "fait", echeance: "2027-01-10T18:00:00+01:00" }), m, f), "faite");
});

const S = (id, tacheId, d, f) => ({ id, tacheId, debut: d, fin: f, type: "travail", titre: "", sourceId: "planificateur" });
const cr = [S("passee", "redac", "2027-01-08T14:00:00+01:00", "2027-01-08T15:00:00+01:00"), S("avenir", "redac", "2027-01-12T14:00:00+01:00", "2027-01-12T15:30:00+01:00"), S("s2", "oral", "2027-01-15T10:00:00+01:00", "2027-01-15T11:00:00+01:00")];
const maintenant = "2027-01-11T09:00:00+01:00";

test("supprimer : sous-tâches retirées, séances passées gardées, dépendantes libérées", () => {
  const r = supprimerTache(taches, cr, "cer", maintenant);
  assert.deepEqual(r.taches.map((t) => t.id), ["oral"]);
  assert.deepEqual(r.taches[0].dependances, []);
  assert.deepEqual(r.creneaux.map((c) => c.id), ["passee", "s2"]);
  assert.deepEqual(r.creneauxRetires.map((c) => c.id), ["avenir"]);
  assert.deepEqual(r.liberees.map((t) => t.id), ["oral"]);
  assert.equal(r.retirees.length, 6);
});

test("laisser tomber : la tâche reste (abandonnée), les faites restent faites", () => {
  const r = laisserTomber(taches, cr, "cer", maintenant);
  assert.equal(r.taches.find((t) => t.id === "cer").etat, "abandonne");
  assert.equal(r.taches.find((t) => t.id === "plan").etat, "fait");
  assert.deepEqual(r.creneaux.map((c) => c.id), ["passee", "s2"]);
});

test("profondeur limitée à 3 niveaux", () => {
  assert.equal(niveau(taches, "concl"), 3);
  assert.equal(peutRattacher(taches, "oral", "concl"), false);
  assert.equal(peutRattacher(taches, "oral", "redac"), true);
  assert.equal(peutRattacher(taches, "redac", "oral"), true); // oral (niveau 1) + redac (hauteur 2) = 3 niveaux : autorisé
  assert.equal(peutRattacher(taches, "cer", "oral"), false); // 1 + 3 = 4 niveaux
});

test("fin estimée et « pas avant » : dernière séance de la tâche bloquante", () => {
  assert.equal(finEstimee(taches, cr, "cer"), "2027-01-12T15:30:00+01:00");
  assert.equal(pasAvant(taches, cr, taches[6]), "2027-01-12T15:30:00+01:00");
});

test("placement : jours sans travail, pause midi, pas avant", () => {
  const journees = [null, { debut: 480, fin: 1080 }, { debut: 480, fin: 1080 }, { debut: 480, fin: 1080 }, { debut: 480, fin: 1080 }, { debut: 480, fin: 1080 }, null];
  let n = 0;
  const r = placerTache({ id: "t", titre: "CER", dureeEstimee: 240, echeance: "2027-01-19T18:00:00+01:00" }, [], {
    maintenant: { date: "2027-01-15", heure: "11:00" }, decalage: () => "+01:00", nouvelId: () => `p${++n}`,
    journees, pause: { debut: 720, fin: 810 }, pasAvant: { date: "2027-01-15", heure: "11:20" },
  });
  // ven 15 dès 11:30, coupé par la pause (12:00) → 30 min ; sam/dim sautés ; lun 18 et mar 19 à 8:00.
  assert.deepEqual(r.propositions.map((c) => [c.debut.slice(0, 16), c.fin.slice(11, 16)]), [
    ["2027-01-15T11:30", "12:00"], ["2027-01-18T08:00", "09:30"], ["2027-01-19T08:00", "09:30"],
  ]);
  assert.equal(r.manque, 30);
});
