/**
 * Exporter (J22, ADR 0019) : Markdown portable (ou zip avec les dessins), et PDF par l'impression.
 * Rien d'autre que le contenu choisi : pas de chemin du coffre, pas d'identifiant, pas de filigrane.
 */
import { octetsPiece, piecesDuTexte } from "../pieces/pieces";
import { blocsDe, corrigeMarkdown, markdownPortable, masquerReponses, nomFichierSur, titreDeNote, zip } from "@grio/core";
import type { NoteBrouillon } from "../etat/types";
import { enregistrerExport } from "../etat/fichiers";

/** Photos du coffre (`pieces/<id>.jpg`) recopiées dans `images/` de l'export, liens réécrits. Absente = lien laissé. */
async function avecPhotos(md: string, prefixe: string): Promise<{ markdown: string; fichiers: Array<{ nom: string; contenu: Uint8Array }> }> {
  const fichiers: Array<{ nom: string; contenu: Uint8Array }> = [];
  const noms = new Map<string, string>();
  for (const id of new Set(piecesDuTexte(md))) {
    try {
      const nom = `images/${prefixe}photo-${noms.size + 1}.jpg`;
      fichiers.push({ nom, contenu: await octetsPiece(id) });
      noms.set(id, nom);
    } catch { /* photo absente de cet appareil : le lien reste */ }
  }
  return { markdown: md.replace(/\]\(pieces\/([A-Za-z0-9-]{1,64})\.jpg\)/g, (m, id: string) => (noms.has(id) ? `](${noms.get(id)})` : m)), fichiers };
}

export interface OptionsExport {
  masquerReponses: boolean;
  /** Export de cours : nom de l'élève sur la page de garde (facultatif). */
  nom?: string;
}

/** Couleurs de l'encre, résolues depuis les jetons du thème clair (fichier autonome, lisible partout). */
function couleurEncre(cle: string): string {
  if (cle === "ink") return "#1a1a1a";
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${cle}`).trim();
  return /^#[0-9a-f]{3,8}$/i.test(v) || /^rgb/i.test(v) ? v : "#1a1a1a";
}

export async function exporterMarkdown(notes: NoteBrouillon[], toutes: NoteBrouillon[], o: OptionsExport, nomCours?: string): Promise<boolean> {
  const titreDe = (cible: string) => {
    const n = toutes.find((x) => x.id === cible) ?? toutes.find((x) => titreDeNote(x).toLowerCase() === cible.toLowerCase());
    return n ? titreDeNote(n) : undefined;
  };
  const pris = new Set<string>();
  const fichiers = new Map(notes.map((n) => [n.id, nomFichierSur(titreDeNote(n), "md", pris)]));
  const fichierDe = (cible: string) => {
    const n = toutes.find((x) => x.id === cible) ?? toutes.find((x) => titreDeNote(x).toLowerCase() === cible.toLowerCase());
    return n ? fichiers.get(n.id) : undefined;
  };
  const options = { titreDe, encre: "svg" as const, couleur: couleurEncre, questions: o.masquerReponses ? ("masquer_reponses" as const) : ("garder" as const) };

  if (notes.length === 1 && !nomCours) {
    const n = notes[0]!;
    const p = markdownPortable(n.texte, options);
    const ph = await avecPhotos(`# ${titreDeNote(n)}\n\n${p.markdown.replace(/^# .*\n+/, "")}`, "");
    const md = ph.markdown;
    // Une note avec un dessin ou une photo part en zip : rien n'est perdu en silence.
    if (!p.images.length && !ph.fichiers.length) return enregistrerExport(fichiers.get(n.id)!, md, { name: "Markdown", extensions: ["md"] });
    const base = fichiers.get(n.id)!.replace(/\.md$/, "");
    return enregistrerExport(`${base}.zip`, zip([{ nom: `${base}/${base}.md`, contenu: md }, ...p.images.map((i) => ({ nom: `${base}/${i.nom}`, contenu: i.svg })),
      ...ph.fichiers.map((f) => ({ nom: `${base}/${f.nom}`, contenu: f.contenu }))]), { name: "Archive zip", extensions: ["zip"] });
  }

  const dossier = nomFichierSur(nomCours ?? "Notes", "x").replace(/\.x$/, "");
  const contenu: Array<{ nom: string; contenu: string | Uint8Array }> = [];
  for (const [k, n] of notes.entries()) {
    const p = markdownPortable(n.texte, { ...options, fichierDe, prefixeImages: `${k + 1}-` });
    const ph = await avecPhotos(`# ${titreDeNote(n)}\n\n${p.markdown.replace(/^# .*\n+/, "")}`, `${k + 1}-`);
    contenu.push({ nom: `${dossier}/${fichiers.get(n.id)!}`, contenu: ph.markdown });
    for (const i of p.images) contenu.push({ nom: `${dossier}/${i.nom}`, contenu: i.svg });
    for (const f of ph.fichiers) contenu.push({ nom: `${dossier}/${f.nom}`, contenu: f.contenu });
  }
  return enregistrerExport(`${dossier}.zip`, zip(contenu), { name: "Archive zip", extensions: ["zip"] });
}

/** Texte à rendre pour l'impression (réponses masquées → corrigé en fin de note). */
export function texteImprime(n: NoteBrouillon, o: OptionsExport): string {
  if (!o.masquerReponses) return n.texte;
  const m = masquerReponses(n.texte);
  return m.texte + corrigeMarkdown(m.corrige);
}

export const aUnDessin = (n: NoteBrouillon) => blocsDe(n.texte).length > 0;
