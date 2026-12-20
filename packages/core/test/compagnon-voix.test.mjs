import { test } from "node:test";
import assert from "node:assert/strict";
import { actionCompagnonValide, vueCompagnonValide, restantFocus, minuteur, prochainCreneau, resumeCompagnon,
  choisirMoteur, aideClavier, plateformeDe, nettoyerDictee, insererDictee, debutDePhrase } from "../dist/index.js";

test("compagnon : actions fermées, vue revalidée et raccourcie", () => {
  assert.deepEqual(actionCompagnonValide({ type: "focus_demarrer" }), { type: "focus_demarrer" });
  assert.equal(actionCompagnonValide({ type: "supprimer_note" }), null);
  assert.equal(actionCompagnonValide({ type: "ouvrir", url: "https://x" }), null);
  assert.equal(actionCompagnonValide("ouvrir"), null);
  const v = vueCompagnonValide({ idees: 2, aFaire: 3, prochain: { titre: "  Réviser\u0007 TCP  " + "x".repeat(300), debut: "2026-12-20T14:00:00.000Z", fin: "2026-12-20T15:00:00.000Z", couleur: "url(x)", tacheId: "t1" } });
  assert.equal(v.prochain.titre.length, 120);
  assert.ok(v.prochain.titre.startsWith("Réviser TCP"));
  assert.equal(v.prochain.couleur, undefined);
  assert.equal(v.prochain.tacheId, "t1");
  assert.equal(vueCompagnonValide({ idees: -1, aFaire: 0 }), null);
  assert.equal(vueCompagnonValide({ idees: 0, aFaire: 0, focus: { titre: "a", debut: "hier", minutes: 25 } }), null);
});

test("compagnon : minuteur depuis le début, prochain pas, résumé", () => {
  const debut = "2026-12-20T10:00:00.000Z", t0 = Date.parse(debut);
  assert.equal(restantFocus({ titre: "x", debut, minutes: 25 }, t0 + 60000), 24 * 60);
  assert.equal(restantFocus({ titre: "x", debut, minutes: 25 }, t0 + 99 * 60000), 0);
  assert.equal(minuteur(24 * 60 + 5), "24:05");
  assert.equal(minuteur(3900), "1 h 05");
  const c = [{ debut: "2026-12-20T13:00:00Z", fin: "2026-12-20T14:00:00Z", titre: "b" }, { debut: "2026-12-20T08:00:00Z", fin: "2026-12-20T09:00:00Z", titre: "a" }];
  assert.equal(prochainCreneau(c, Date.parse("2026-12-20T10:00:00Z")).titre, "b");
  assert.equal(prochainCreneau(c, Date.parse("2026-12-20T15:00:00Z")), undefined);
  assert.match(resumeCompagnon({ idees: 0, aFaire: 0, focus: { titre: "DM", debut, minutes: 25 } }, t0 + 60000), /24 min restantes/);
});

test("voix : rien ne part en ligne sans accord", () => {
  assert.equal(choisirMoteur({ appareil: true, enLigne: true }, false), "appareil");
  assert.equal(choisirMoteur({ appareil: false, enLigne: true }, false), "clavier");
  assert.equal(choisirMoteur({ appareil: false, enLigne: true }, true), "en-ligne");
  assert.equal(choisirMoteur({ appareil: false, enLigne: false }, true), "clavier");
  assert.equal(aideClavier("windows").touches, "Windows + H");
  assert.equal(plateformeDe("Mozilla/5.0 (Linux; Android 14)"), "android");
  assert.equal(plateformeDe("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131"), "windows");
});

test("voix : ponctuation dite, espaces à la française, majuscules, contrôle retiré", () => {
  assert.equal(nettoyerDictee("acheter du pain virgule des œufs point final"), "Acheter du pain, des œufs.");
  assert.equal(nettoyerDictee("tu viens point d'interrogation oui"), "Tu viens ? Oui");
  assert.equal(nettoyerDictee("titre deux points le TCP point à la ligne ensuite", { multiligne: true }), "Titre : le TCP.\nEnsuite");
  assert.equal(nettoyerDictee("un à la ligne deux"), "Un deux");
  assert.equal(nettoyerDictee("il dit ouvre les guillemets bonjour ferme les guillemets"), "Il dit « bonjour »");
  assert.equal(nettoyerDictee("le point de vue"), "Le point de vue");
  assert.equal(nettoyerDictee("a\u202eb\u0000c"), "A b c");
  assert.equal(nettoyerDictee("suite du texte", { debutPhrase: false }), "suite du texte");
  assert.equal(nettoyerDictee("x".repeat(3000)).length, 2000);
});

test("voix : insertion au curseur avec les bonnes espaces", () => {
  assert.deepEqual(insererDictee("", 0, "Bonjour"), { texte: "Bonjour", curseur: 7 });
  const r = insererDictee("Réviser demain", 7, "le TCP");
  assert.equal(r.texte, "Réviser le TCP demain");
  assert.equal(r.texte.slice(0, r.curseur), "Réviser le TCP");
  assert.equal(insererDictee("Fini", 4, ", ensuite").texte, "Fini, ensuite");
  assert.equal(insererDictee("abc", 3, "d".repeat(10), 8).texte.length, 8);
  assert.ok(debutDePhrase("Fini. "));
  assert.ok(!debutDePhrase("Je pense"));
});

test("saisie dictée : la virgule restée avant la date est retirée du titre", async () => {
  const { analyserSaisie } = await import("../dist/index.js");
  const a = analyserSaisie("Rendre le dm de physique, vendredi", { aujourdhui: "2026-12-20", heureActuelle: "10:00", espaces: [] });
  assert.equal(a.titre, "Rendre le dm de physique");
});

test("titre automatique : intertitre, sinon 6 mots de la première phrase, sinon date", async () => {
  const { titreAutomatique, noteVersFichier, fichierVersNote } = await import("../dist/index.js");
  assert.equal(titreAutomatique("intro\n## Le modèle **OSI**\ntexte"), "Le modèle OSI");
  assert.equal(titreAutomatique("- [ ] Le protocole TCP garantit l'ordre des paquets. Ensuite UDP"), "Le protocole TCP garantit l'ordre des…");
  assert.equal(titreAutomatique("Voir [[Réseaux|le cours]] demain."), "Voir le cours demain");
  assert.equal(titreAutomatique("Chiffrement : bases"), "Chiffrement");
  assert.equal(titreAutomatique("", "2026-12-20T10:00:00"), "Note du 20/12");
  const f = noteVersFichier({ id: "n1", titre: "X", titreAuto: true, texte: "a", modifieLe: "2026-12-20T10:00:00Z" });
  assert.match(f, /titre_auto: true/);
  assert.equal(fichierVersNote(f, "n1").titreAuto, true);
});
