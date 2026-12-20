/**
 * Image Markdown standard (`![alt](pieces/<id>.jpg)`) affichée depuis le coffre :
 * le chemin reste portable dans le fichier ; à l'écran, une URL `blob:` lue par une commande étroite.
 */
import Image from "@tiptap/extension-image";
import { idDePiece, urlPiece } from "./pieces";

export const ImagePiece = Image.extend({
  addNodeView() {
    return ({ node }) => {
      const fig = document.createElement("span");
      fig.className = "image-piece";
      const img = document.createElement("img");
      img.alt = node.attrs.alt ?? "";
      img.draggable = false;
      fig.append(img);
      const src = String(node.attrs.src ?? "");
      const id = idDePiece(src);
      if (id) {
        fig.setAttribute("aria-busy", "true");
        urlPiece(id).then((u) => { img.src = u; }).catch(() => { fig.classList.add("absente"); fig.dataset.message = "Photo introuvable sur cet appareil"; })
          .finally(() => fig.removeAttribute("aria-busy"));
      } else if (/^(data:image\/|blob:)/.test(src)) {
        img.src = src;
      } else {
        // Aucune image distante (CSP) : on montre le texte alternatif.
        fig.classList.add("absente");
        fig.dataset.message = img.alt || "Image externe non affichée";
      }
      return { dom: fig };
    };
  },
}).configure({ inline: false, allowBase64: false });
