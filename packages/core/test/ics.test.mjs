import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { devinerEspace, lireIcs } from "../dist/index.js";

// Europe/Paris simplifié : heure d'été du 28 mars au 31 octobre 2027.
const decalage = (date) => (date >= "2027-03-28" && date < "2027-10-31" ? "+02:00" : "+01:00");
const texte = readFileSync(new URL("./fixtures/edt-exemple.ics", import.meta.url), "utf8");
const cal = lireIcs(texte, { decalage });
const resume = cal.evenements.map((e) => `${e.titre} ${e.debut}→${e.fin.slice(11, 16)}`);

test("nom du calendrier, événements, ignorés", () => {
  assert.equal(cal.nom, "EDT A3 Cyber");
  assert.deepEqual(resume, [
    "Prosit aller - Cybersécurité 2027-01-11T08:30:00+01:00→10:30",
    "Anglais 2027-01-12T14:00:00+01:00→15:30",
    "Mathématiques appliquées 2027-01-15T10:00:00+01:00→11:30",
    "Anglais (déplacé) 2027-01-19T16:00:00+01:00→17:30",
    "Anglais 2027-01-21T14:00:00+01:00→15:30",
  ]);
  assert.equal(cal.ignores, 2); // journée entière + annulé
});

test("ligne repliée et texte échappé", () => {
  assert.equal(cal.evenements[0].lieu, "Salle 204, bâtiment B");
});

test("passage à l'heure d'été : l'heure murale est conservée", () => {
  const ics = "BEGIN:VEVENT\nUID:x\nDTSTART:20270322T090000\nDTEND:20270322T100000\nRRULE:FREQ=WEEKLY;UNTIL=20270405\nSUMMARY:TD\nEND:VEVENT";
  assert.deepEqual(lireIcs(ics, { decalage }).evenements.map((e) => e.debut), [
    "2027-03-22T09:00:00+01:00", "2027-03-29T09:00:00+02:00", "2027-04-05T09:00:00+02:00",
  ]);
});

test("UTC converti avec le décalage d'été", () => {
  const ics = "BEGIN:VEVENT\nUID:y\nDTSTART:20270601T070000Z\nDTEND:20270601T080000Z\nSUMMARY:Oral\nEND:VEVENT";
  assert.equal(lireIcs(ics, { decalage }).evenements[0].debut, "2027-06-01T09:00:00+02:00");
});

test("répétition sans fin plafonnée, fréquence non gérée ignorée", () => {
  const sansFin = "BEGIN:VEVENT\nUID:z\nDTSTART:20270104T080000\nRRULE:FREQ=DAILY\nSUMMARY:Sport\nEND:VEVENT";
  assert.equal(lireIcs(sansFin, { decalage, maxOccurrences: 10 }).evenements.length, 10);
  const mensuel = "BEGIN:VEVENT\nUID:m\nDTSTART:20270104T080000\nRRULE:FREQ=MONTHLY\nSUMMARY:Bilan\nEND:VEVENT";
  assert.deepEqual([lireIcs(mensuel, { decalage }).evenements.length, lireIcs(mensuel, { decalage }).ignores], [0, 1]);
});

test("devinerEspace", () => {
  const espaces = [
    { id: "cyber", nom: "Cybersécurité", type: "matiere" },
    { id: "maths", nom: "Mathématiques", type: "matiere" },
    { id: "travail", nom: "Travail (alternance)", type: "activite" },
  ];
  assert.equal(devinerEspace("Prosit aller - Cybersécurité", espaces), "cyber");
  assert.equal(devinerEspace("Mathématiques appliquées", espaces), "maths");
  assert.equal(devinerEspace("Travaux pratiques réseau", espaces), undefined);
  assert.equal(devinerEspace("TD Maths", espaces), "maths");
  assert.equal(devinerEspace("Semaine en entreprise", espaces), undefined);
});
