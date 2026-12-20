import { test } from "node:test";
import assert from "node:assert/strict";
import { comparer, creneauxDepuis, decision, etatLisible, lienMasque, lireIcs, normaliserLien, resumeChangements, abonnementValide, valider } from "../dist/index.js";

const decalage = () => "+01:00";
const cal = (...evts) => ["BEGIN:VCALENDAR", ...evts.flat(), "END:VCALENDAR"].join("\r\n");
const ev = (uid, debut, fin, titre = "Maths", extra = []) => ["BEGIN:VEVENT", `UID:${uid}`, `DTSTART:${debut}`, `DTEND:${fin}`, `SUMMARY:${titre}`, ...extra, "END:VEVENT"];
const type = (id) => (id ? "cours" : "cours");

test("identifiants stables d'une actualisation à l'autre, occurrence déplacée comprise", () => {
  const serie = ev("s1", "20270104T080000Z", "20270104T090000Z", "Maths", ["RRULE:FREQ=WEEKLY;COUNT=3"]);
  const v1 = creneauxDepuis(lireIcs(cal(serie), { decalage }), "abo-1", {}, type);
  // La 2e séance est déplacée d'une heure (RECURRENCE-ID) ; un cours unique est ajouté.
  const v2 = creneauxDepuis(lireIcs(cal(serie, ev("s1", "20270111T100000Z", "20270111T110000Z", "Maths", ["RECURRENCE-ID:20270111T080000Z"]), ev("u2", "20270105T080000Z", "20270105T090000Z", "Anglais")), { decalage }), "abo-1", {}, type);
  assert.equal(v1.length, 3);
  assert.equal(new Set(v1.map((c) => c.id)).size, 3);
  for (const c of v1) assert.ok(v2.some((d) => d.id === c.id), "chaque séance garde son identifiant");
  const d = comparer(v1, v2);
  assert.deepEqual(d, { ajoutes: 1, retires: 0, deplaces: 1, renommes: 0 });
  assert.equal(resumeChangements(d), "1 cours déplacé · 1 ajouté");
  assert.equal(resumeChangements(comparer(v1, v1)), "");
});

test("UID dupliqués : identifiants quand même uniques", () => {
  const c = creneauxDepuis(lireIcs(cal(ev("x", "20270104T080000Z", "20270104T090000Z"), ev("x", "20270105T080000Z", "20270105T090000Z")), { decalage }), "s", {}, type);
  assert.equal(new Set(c.map((x) => x.id)).size, 2);
});

test("correspondances de l'élève, puis devinette pour un intitulé nouveau", () => {
  const k = lireIcs(cal(ev("a", "20270104T080000Z", "20270104T090000Z", "Maths"), ev("b", "20270104T100000Z", "20270104T110000Z", "Physique"), ev("c", "20270104T120000Z", "20270104T130000Z", "Sport")), { decalage });
  const c = creneauxDepuis(k, "s", { Maths: "e1", Sport: "" }, type, (t) => (t === "Physique" ? "e2" : "e9"));
  assert.deepEqual(c.map((x) => x.espaceId), ["e1", "e2", undefined]);
});

test("jamais remplacé par du vide ; grosse disparition à confirmer", () => {
  const anciens = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, debut: "a", fin: "b", titre: "t", type: "cours", sourceId: "s" }));
  assert.equal(decision(anciens, []), "vide");
  assert.equal(decision(anciens, anciens.slice(0, 4)), "confirmer");
  assert.equal(decision(anciens, anciens.slice(0, 6)), "appliquer");
  assert.equal(decision([], []), "appliquer");
});

test("liens : https/webcal seulement, sans identifiants, masqués à l'affichage", () => {
  assert.deepEqual(normaliserLien(" webcal://edt.univ.fr/a.ics?k=1 "), { ok: true, url: "https://edt.univ.fr/a.ics?k=1" });
  for (const l of ["http://edt.fr/a", "file:///c:/x", "https://a:b@edt.fr/x", "javascript:alert(1)", "edt.fr"]) assert.equal(normaliserLien(l).ok, false, l);
  assert.equal(lienMasque("https://edt.univ.fr/a.ics?token=SECRET"), "edt.univ.fr •••");
  assert.ok(!lienMasque("https://edt.univ.fr/a.ics?token=SECRET").includes("SECRET"));
});

test("état lisible : calme, puis « vérifie le lien » après 7 jours d'échecs", () => {
  const t = Date.parse("2027-01-10T12:00:00Z");
  assert.equal(etatLisible({ reussiLe: "2027-01-10T10:00:00Z" }, t).texte, "Actualisé il y a 2 h");
  const e = etatLisible({ reussiLe: "2027-01-09T12:00:00Z", echecDepuis: "2027-01-10T06:00:00Z", message: "Connexion impossible (pas de réseau ?)." }, t);
  assert.equal(e.verifier, false);
  assert.match(e.texte, /^Dernière version gardée/);
  assert.equal(etatLisible({ echecDepuis: "2027-01-02T12:00:00Z", message: "Accès refusé" }, t).verifier, true);
});

test("archive : abonnement validé strictement", () => {
  const ok = { id: "abo-1", nom: "ENT", url: "https://edt.fr/a.ics", correspondances: { Maths: "e1" }, ajouteLe: "2027-01-01T00:00:00Z" };
  assert.ok(abonnementValide(ok));
  assert.ok(!abonnementValide({ ...ok, url: "http://edt.fr/a.ics" }));
  assert.ok(!abonnementValide({ ...ok, correspondances: { Maths: 3 } }));
  const base = { espaces: [], taches: [], creneaux: [], notes: [], vues: [], journal: [], alias: {}, tombes: [] };
  assert.equal(valider({ ...base, abonnements: [ok] }).abonnements.length, 1);
  assert.throws(() => valider({ ...base, abonnements: [{ ...ok, url: "file:///etc/passwd" }] }));
  assert.deepEqual(valider(base).abonnements, []);
});
