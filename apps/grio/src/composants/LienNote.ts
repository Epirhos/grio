/**
 * Lien vers une note dans l'éditeur (ADR 0006).
 * Markdown : `[[id|Titre]]` (ou `[[Titre]]` tapé à la main). Affiché comme une pastille :
 * le libellé vient du titre ACTUEL de la note visée ; note absente = pastille grise.
 */
import { Node, mergeAttributes } from "@tiptap/core";

export interface OptionsLien {
  /** Titre actuel de la note visée, ou `undefined` si elle n'existe pas (plus). */
  titreDe: (cible: string) => { id: string; titre: string } | undefined;
  ouvrir: (cible: string, repli: string) => void;
}

const MOTIF = /^\[\[([^\[\]|\n]{1,200})(?:\|([^\[\]\n]{1,200}))?\]\]/;

export const LienNote = Node.create<OptionsLien>({
  name: "lienNote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return { titreDe: () => undefined, ouvrir: () => {} };
  },

  addAttributes() {
    return { cible: { default: "" }, repli: { default: "" } };
  },

  parseHTML() {
    return [{ tag: "span[data-lien-note]", getAttrs: (el) => ({ cible: (el as HTMLElement).dataset.cible ?? "", repli: (el as HTMLElement).textContent ?? "" }) }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-lien-note": "", "data-cible": node.attrs.cible }), node.attrs.repli || node.attrs.cible];
  },

  renderText({ node }) {
    return node.attrs.repli || node.attrs.cible;
  },

  markdownTokenizer: {
    name: "lienNote",
    level: "inline",
    start: (src: string) => src.indexOf("[["),
    tokenize(src: string) {
      const m = MOTIF.exec(src);
      if (!m) return undefined;
      return { type: "lienNote", raw: m[0], attributes: { cible: m[1]!.trim(), repli: (m[2] ?? m[1]!).trim() } };
    },
  },

  parseMarkdown(token) {
    const a = (token as { attributes?: { cible: string; repli: string } }).attributes ?? { cible: "", repli: "" };
    return { type: "lienNote", attrs: a };
  },

  renderMarkdown(node) {
    const { cible, repli } = node.attrs ?? {};
    // Libellé de repli à jour au moment de l'écriture, sans « | » ni « ] » qui casseraient la syntaxe.
    const propre = String(repli ?? "").replace(/[\[\]|\n]/g, " ").trim();
    return propre && propre !== cible ? `[[${cible}|${propre}]]` : `[[${cible}]]`;
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.dataset.lienNote = "";
      dom.setAttribute("role", "link");
      dom.tabIndex = -1;
      const cible = this.options.titreDe(node.attrs.cible);
      dom.className = `lien-note${cible ? "" : " absente"}`;
      dom.textContent = cible ? cible.titre : node.attrs.repli || node.attrs.cible;
      dom.title = cible ? `Ouvrir « ${cible.titre} »` : "Cette note n'existe pas (ou plus). Toucher pour la créer.";
      dom.addEventListener("click", (e) => { e.preventDefault(); this.options.ouvrir(node.attrs.cible, node.attrs.repli); });
      return { dom };
    };
  },
});
