// Régénère docs/CONTEXTE.md : carte compacte du code pour un assistant de développement (ADR 0036).
// Une ligne par module, tirée de son commentaire d'en-tête. `node scripts/contexte.mjs`
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const racine = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const dossiers = ["packages/core/src", "packages/mcp-server/src", "apps/grio/src", "apps/grio/src-tauri/src"];

function fichiers(d) {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? fichiers(p) : /\.(ts|tsx|rs)$/.test(n) && !n.endsWith(".d.ts") ? [p] : [];
  });
}
function resume(p) {
  const t = readFileSync(p, "utf8");
  const m = /^\s*(?:\/\*\*?([\s\S]*?)\*\/|((?:\s*\/\/[!/]?.*\n)+))/.exec(t);
  const brut = (m?.[1] ?? m?.[2] ?? "").replace(/^\s*(\*|\/\/[!/]?)\s?/gm, "").replace(/\s+/g, " ").trim();
  const phrase = brut.split(/(?<=\.)\s/)[0] ?? "";
  return phrase.length > 150 ? phrase.slice(0, 147) + "…" : phrase;
}
const lignes = [
  "# Contexte du code (généré)",
  "",
  "Carte pour reprendre le projet sans tout relire : `node scripts/contexte.mjs` la régénère. Règles : CLAUDE.md ;",
  "décisions : docs/03-architecture/adr/ ; priorités : docs/01-produit/backlog-mvp.md ; vérifier : `npm test` + `npm run typecheck`.",
  "Lire d'abord ce fichier, puis seulement les modules concernés ; les tests (packages/*/test) servent de spécification.",
  "",
];
for (const d of dossiers) {
  const abs = join(racine, d);
  try { statSync(abs); } catch { continue; }
  lignes.push(`## ${d}`, "");
  for (const f of fichiers(abs).sort()) lignes.push(`- \`${relative(abs, f).replace(/\\/g, "/")}\` — ${resume(f) || "(sans en-tête)"}`);
  lignes.push("");
}
writeFileSync(join(racine, "docs/CONTEXTE.md"), lignes.join("\n"));
console.log(`docs/CONTEXTE.md : ${lignes.length} lignes`);
