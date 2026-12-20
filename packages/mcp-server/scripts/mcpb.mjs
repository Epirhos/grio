/**
 * Construit l'extension de bureau `dist/grio.mcpb` (format MCPB : zip avec manifest.json à la racine).
 * Fichier figé, identique sur tous les postes : aucun chemin ni donnée propre à l'élève (ADR 0014).
 * Le serveur trouve lui-même le coffre dans le dossier de données de Grio.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { deflateRawSync, crc32 } from "node:zlib";

const ici = (p) => new URL(p, import.meta.url);
const serveur = readFileSync(ici("../dist/grio-mcp.js"));
const icone = readFileSync(ici("../../../apps/grio/src-tauri/icons/icon.png"));
const version = /VERSION_SERVEUR_MCP = "([^"]+)"/.exec(readFileSync(ici("../../core/src/index.ts"), "utf8"))[1];

const outils = [
  ["lister_cours", "Liste les cours et activités que l'élève partage."],
  ["chercher_notes", "Cherche dans les notes partagées."],
  ["lire_note", "Lit une note partagée et ses liens."],
  ["lister_taches", "Liste les tâches, échéances et étapes."],
  ["emploi_du_temps", "Lit le Planning et le temps libre (14 jours au plus)."],
  ["revisions_du_jour", "Questions des cartes à réviser aujourd'hui (sans les réponses)."],
  ["reveler_reponse", "Révèle la réponse d'une carte, après une tentative de l'élève."],
];

const manifeste = {
  manifest_version: "0.3",
  name: "grio",
  display_name: "Grio",
  version,
  description: "Lecture seule de tes cours, notes, tâches, Planning et révisions Grio.",
  long_description:
    "Permet à l'assistant de lire, sans rien modifier, ce que tu partages depuis Grio › Réglages › Assistant IA. " +
    "L'accès reste réglé dans Grio : interrupteur, choix des cours, mode examen, journal des accès. " +
    "Les notes « Privée » ne sont jamais transmises. Ce que l'assistant lit est envoyé au fournisseur de l'assistant " +
    "(Anthropic pour Claude) pour qu'il te réponde. L'extension elle-même ne se connecte à aucun service.",
  author: { name: "Grio" },
  icon: "icon.png",
  server: {
    type: "node",
    entry_point: "server/grio-mcp.js",
    mcp_config: { command: "node", args: ["${__dirname}/server/grio-mcp.js"] },
  },
  tools: outils.map(([name, description]) => ({ name, description })),
  keywords: ["notes", "études", "révision", "planning"],
  compatibility: { platforms: ["win32", "darwin", "linux"], runtimes: { node: ">=20.0.0" } },
};

/** Zip minimal (deflate), dates fixes : même contenu, mêmes octets. */
function zip(fichiers) {
  const locaux = [], centraux = [];
  let decalage = 0;
  for (const [nom, donnees] of fichiers) {
    const n = Buffer.from(nom, "utf8"), comp = deflateRawSync(donnees, { level: 9 }), crc = crc32(donnees);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(8, 8);
    l.writeUInt16LE(0, 10); l.writeUInt16LE(0x5a21, 12); // 2025-01-01
    l.writeUInt32LE(crc, 14); l.writeUInt32LE(comp.length, 18); l.writeUInt32LE(donnees.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x5a21, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(donnees.length, 24); c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(decalage, 42);
    locaux.push(l, n, comp); centraux.push(c, n);
    decalage += 30 + n.length + comp.length;
  }
  const central = Buffer.concat(centraux), fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(fichiers.length, 8); fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(central.length, 12); fin.writeUInt32LE(decalage, 16);
  return Buffer.concat([...locaux, central, fin]);
}

const archive = zip([
  ["manifest.json", Buffer.from(JSON.stringify(manifeste, null, 2), "utf8")],
  ["icon.png", icone],
  ["server/grio-mcp.js", serveur],
]);
writeFileSync(ici("../dist/grio.mcpb"), archive);
console.log(`grio.mcpb ${version} : ${(archive.length / 1024).toFixed(0)} Ko`);
