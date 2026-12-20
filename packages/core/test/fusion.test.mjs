import { test } from "node:test";
import assert from "node:assert/strict";
import { horodater, fusionner, horlogeNeuve, tic, recevoir, formater } from "../dist/index.js";

const T0 = Date.UTC(2027, 0, 11, 9);
const vide = () => ({ espaces: [], taches: [], creneaux: [], notes: [], vues: [], journal: [], alias: {}, tombes: [] });
/** Un appareil : état + horloge ; `faire` applique une modification locale horodatée. */
function appareil(nom) {
  const a = { etat: vide(), horloge: horlogeNeuve(nom), t: T0 };
  a.faire = (f) => { a.t += 1000; const apres = f(a.etat); const r = horodater(a.etat, apres, a.horloge, a.t); a.etat = r.etat; a.horloge = r.horloge; };
  a.importer = (autre) => { a.t += 1000; const r = fusionner(a.etat, structuredClone(autre.etat), a.horloge, a.t); a.etat = r.replique; a.horloge = r.horloge; return r.resume; };
  return a;
}
const note = (id, texte) => ({ id, titre: "", texte, modifieLe: "x" });
const contenu = (e) => JSON.stringify(["espaces", "taches", "creneaux", "notes", "vues"].map((c) => e[c].map(({ sync, ...o }) => o).sort((a, b) => a.id.localeCompare(b.id))));

test("HLC : monotone malgré une horloge qui recule, et en avance sur ce qu'il reçoit", () => {
  let h = horlogeNeuve("pc");
  h = tic(h, 1000); const a = formater(h);
  h = tic(h, 500); const b = formater(h);
  assert.ok(b > a);
  const loin = formater({ ms: 99999, compteur: 3, appareil: "tel" });
  h = recevoir(h, loin, 1000); h = tic(h, 1000);
  assert.ok(formater(h) > loin);
});

test("horodater : création, modification, suppression (pierre tombale) ; inchangé garde sa version", () => {
  const pc = appareil("pc");
  pc.faire((e) => ({ ...e, notes: [note("n1", "a"), note("n2", "b")] }));
  const v1 = pc.etat.notes[0].hlc;
  pc.faire((e) => ({ ...e, notes: [{ ...e.notes[0], texte: "a2" }, e.notes[1]] }));
  assert.ok(pc.etat.notes[0].hlc > v1);
  assert.equal(pc.etat.notes[1].hlc, pc.etat.notes[1].hlc);
  pc.faire((e) => ({ ...e, notes: [e.notes[0]] }));
  assert.deepEqual(pc.etat.tombes.map((t) => t.id), ["n2"]);
});

test("transfert simple puis modification d'un seul côté : pas de conflit, la modification passe", () => {
  const pc = appareil("pc"), tel = appareil("tel");
  pc.faire((e) => ({ ...e, notes: [note("n1", "cours")], taches: [{ id: "t1", titre: "CER" }] }));
  let r = tel.importer(pc);
  assert.equal(r.ajoutes, 2);
  tel.faire((e) => ({ ...e, notes: [{ ...e.notes[0], texte: "cours + ajout dans le train" }] }));
  r = pc.importer(tel);
  assert.deepEqual([r.modifies, r.conflits.length], [1, 0]);
  assert.equal(pc.etat.notes[0].texte, "cours + ajout dans le train");
  // Le PC modifie à son tour, le téléphone n'a rien touché : toujours pas de conflit.
  pc.faire((e) => ({ ...e, notes: [{ ...e.notes[0], texte: "v3" }] }));
  r = tel.importer(pc);
  assert.deepEqual([r.modifies, r.conflits.length], [1, 0]);
  assert.equal(contenu(pc.etat), contenu(tel.etat));
});

test("modifié des deux côtés : les deux versions sont gardées, et le résultat converge", () => {
  const pc = appareil("pc"), tel = appareil("tel");
  pc.faire((e) => ({ ...e, notes: [note("n1", "base")] }));
  tel.importer(pc);
  pc.faire((e) => ({ ...e, notes: [{ ...e.notes[0], texte: "version PC" }] }));
  tel.faire((e) => ({ ...e, notes: [{ ...e.notes[0], texte: "version tél" }] }));
  const snapPc = structuredClone(pc.etat), snapTel = structuredClone(tel.etat);
  const r = pc.importer(tel);
  assert.equal(r.conflits.length, 1);
  assert.deepEqual(pc.etat.notes.map((n) => n.texte).sort(), ["version PC", "version tél"]);
  tel.importer({ etat: snapPc });
  assert.equal(contenu(tel.etat), contenu(pc.etat), "l'ordre des imports ne change pas le contenu");
  // Rejouer le même import ne change rien.
  const avant = contenu(pc.etat);
  const r2 = pc.importer({ etat: snapTel });
  assert.equal(contenu(pc.etat), avant);
  assert.ok(r2.conflits.length <= 1); // au plus signalé à nouveau, jamais de copie en plus
  assert.equal(pc.etat.notes.length, 2);
});

test("supprimé d'un côté, intact de l'autre : supprimé ; supprimé contre modifié : la modification gagne", () => {
  const pc = appareil("pc"), tel = appareil("tel");
  pc.faire((e) => ({ ...e, notes: [note("a", "a"), note("b", "b")] }));
  tel.importer(pc);
  pc.faire((e) => ({ ...e, notes: e.notes.filter((n) => n.id !== "a" && n.id !== "b") }));
  tel.faire((e) => ({ ...e, notes: e.notes.map((n) => (n.id === "b" ? { ...n, texte: "b modifiée" } : n)) }));
  const r = tel.importer(pc);
  assert.deepEqual(tel.etat.notes.map((n) => n.id), ["b"]);
  assert.equal(r.supprimes, 1);
  pc.importer(tel);
  assert.deepEqual(pc.etat.notes.map((n) => [n.id, n.texte]), [["b", "b modifiée"]]);
});

test("journal de révision : union, rien de perdu, rien en double", () => {
  const pc = appareil("pc"), tel = appareil("tel");
  pc.etat.journal = [{ id: "r1", carteId: "c", date: "2027-01-10", note: 3, question: "q", noteId: "n" }];
  tel.etat.journal = [{ id: "r2", carteId: "c", date: "2027-01-11", note: 1, question: "q", noteId: "n" }];
  const r = pc.importer(tel);
  assert.equal(r.revisions, 1);
  pc.importer(tel);
  assert.deepEqual(pc.etat.journal.map((e) => e.id), ["r1", "r2"]);
});

import { emballer, deballer, infosArchive, ErreurTransfert } from "../dist/index.js";
test("archive .grio : chiffrée par défaut, mauvais mot de passe refusé, schéma validé", async () => {
  const r = { ...vide(), notes: [note("n1", "secret de cours")] };
  const a = await emballer(r, "pc", "correct horse");
  assert.doesNotMatch(a, /secret de cours/);
  assert.equal(infosArchive(a).chiffree, true);
  assert.equal((await deballer(a, "correct horse")).replique.notes[0].texte, "secret de cours");
  await assert.rejects(deballer(a, "faux"), (e) => e instanceof ErreurTransfert && e.raison === "mot_de_passe");
  await assert.rejects(deballer(a), (e) => e.raison === "mot_de_passe");
  const clair = await emballer(r, "pc");
  assert.equal(infosArchive(clair).chiffree, false);
  const piege = clair.replace('\\"id\\":\\"n1\\"', '\\"id\\":\\"../../evil\\"');
  assert.notEqual(piege, clair);
  await assert.rejects(deballer(piege), (e) => e.raison === "contenu");
  await assert.rejects(deballer("{}"), (e) => e.raison === "format");
  await assert.rejects(deballer(clair.replace('"version":1', '"version":9')), (e) => e.raison === "version");
});

import { noteVersFichier, fichierVersNote, versionnerTout } from "../dist/index.js";
test("versions des notes conservées dans l'en-tête ; données anciennes versionnées une fois", () => {
  const f = noteVersFichier({ id: "n1", titre: "t", texte: "x", modifieLe: "m", hlc: "000000001-0000-pc", sync: "000000001-0000-pc" });
  const n = fichierVersNote(f, "z");
  assert.deepEqual([n.hlc, n.sync], ["000000001-0000-pc", "000000001-0000-pc"]);
  assert.equal(fichierVersNote(f.replace("version: 000000001-0000-pc", "version: ../x"), "z").hlc, undefined);
  const v = versionnerTout({ ...vide(), notes: [note("a", "a"), { ...note("b", "b"), hlc: "000000009-0000-pc" }] }, horlogeNeuve("pc"), T0);
  assert.ok(v.etat.notes[0].hlc);
  assert.equal(v.etat.notes[1].hlc, "000000009-0000-pc");
});
