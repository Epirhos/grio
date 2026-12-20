/** Couleurs d'encre : liste fermée de tokens (jamais de valeur libre dans le style). Partagée par l'écriture et la planche. */
export const COULEURS: Array<{ cle: string; nom: string }> = [
  { cle: "ink", nom: "Encre" }, { cle: "subject-blue", nom: "Bleu" }, { cle: "subject-green", nom: "Vert" },
  { cle: "subject-amber", nom: "Ambre" }, { cle: "subject-violet", nom: "Violet" }, { cle: "subject-teal", nom: "Sarcelle" }, { cle: "subject-rose", nom: "Rose" },
];
export const varCouleur = (cle: string) => (cle === "ink" || !COULEURS.some((c) => c.cle === cle) ? "var(--text)" : `var(--${cle})`);
