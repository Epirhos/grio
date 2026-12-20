/**
 * Mots écrits (A4, J38, ADR 0035) : compte des mots d'une note et des mots ajoutés pendant une séance.
 * Ne comptent pas : code, formules, adresses, liens de note, syntaxe Markdown, encre et photos.
 */
export function compterMots(markdown: string): number {
  const texte = markdown
    .replace(/^---\n[\s\S]*?\n---\n?/, "")
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$\n]+\$/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[\[[^\]]*\]\]/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ");
  return (texte.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Instantané : mots par note. */
export type Instantane = Record<string, number>;

export function instantane(notes: readonly { id: string; texte: string }[]): Instantane {
  return Object.fromEntries(notes.map((n) => [n.id, compterMots(n.texte)]));
}

/** Mots ajoutés entre deux instantanés : une note qui raccourcit compte zéro, jamais en négatif. */
export function motsAjoutes(avant: Instantane, apres: Instantane): number {
  let total = 0;
  for (const [id, n] of Object.entries(apres)) total += Math.max(0, n - (avant[id] ?? 0));
  return total;
}

/** « 1 840 mots » (espace fine insécable des milliers). */
export const enMots = (n: number) => `${n.toLocaleString("fr-FR")} mot${n > 1 ? "s" : ""}`;

/** Mots écrits cette semaine dans un espace (séances d'écriture dont la date tombe dans [lundi, lundi + 7 j[). */
export function motsDeLaSemaine(ecritures: readonly { espaceId: string; date: string; mots: number }[], espaceId: string, dansSemaine: (iso: string) => boolean): number {
  return ecritures.filter((e) => e.espaceId === espaceId && dansSemaine(e.date)).reduce((s, e) => s + e.mots, 0);
}

export function ecritureValide(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.espaceId === "string" && typeof o.date === "string" && !Number.isNaN(Date.parse(o.date))
    && typeof o.mots === "number" && Number.isInteger(o.mots) && o.mots >= 0 && o.mots <= 200_000;
}
