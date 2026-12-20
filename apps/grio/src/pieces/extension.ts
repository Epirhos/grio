/**
 * Image Markdown standard (`![alt](pieces/<id>.jpg)`) affichée depuis le coffre :
 * le chemin reste portable dans le fichier ; à l'écran, une URL `blob:` lue par une commande étroite.
 *
 * J46 (ADR 0043) : redimensionner (poignées, ratio gardé), placer (gauche, centre, droite) et déplacer
 * (glisser l'image sélectionnée). Largeur et place sont rangées dans le titre Markdown de l'image,
 * `"grio:l=60;p=droite"` : le fichier reste du Markdown lisible partout.
 */
import Image from "@tiptap/extension-image";
import { idDePiece, urlPiece } from "./pieces";

export type PlaceImage = "centre" | "gauche" | "droite";
const PLACES: PlaceImage[] = ["gauche", "centre", "droite"];
const NOM_PLACE: Record<PlaceImage, string> = { gauche: "À gauche, le texte à droite", centre: "Centrée", droite: "À droite, le texte à gauche" };

/** Lit `grio:l=60;p=droite` dans le titre ; le reste du titre est gardé tel quel. */
export function lireMiseEnPage(titre: string | null | undefined): { largeur: number | null; place: PlaceImage; titre: string } {
  const t = String(titre ?? "");
  const m = /(?:^|\s)grio:([^\s]+)$/.exec(t);
  let largeur: number | null = null, place: PlaceImage = "centre";
  if (m) {
    for (const part of m[1]!.split(";")) {
      const [k, v] = part.split("=");
      if (k === "l" && v && /^\d{1,3}$/.test(v)) largeur = Math.max(15, Math.min(100, Number(v)));
      if (k === "p" && (PLACES as string[]).includes(v ?? "")) place = v as PlaceImage;
    }
  }
  return { largeur, place, titre: m ? t.slice(0, m.index).trim() : t };
}
export function ecrireMiseEnPage(titre: string, largeur: number | null, place: PlaceImage): string {
  const parts = [...(largeur && largeur < 100 ? [`l=${Math.round(largeur)}`] : []), ...(place !== "centre" ? [`p=${place}`] : [])];
  return [titre.trim(), parts.length ? `grio:${parts.join(";")}` : ""].filter(Boolean).join(" ");
}

export const ImagePiece = Image.extend({
  draggable: true,
  addAttributes() {
    return {
      ...this.parent?.(),
      largeur: { default: null, rendered: false },
      place: { default: "centre", rendered: false },
    };
  },
  parseMarkdown: (token, helpers) => {
    const mp = lireMiseEnPage(token.title as string | null | undefined);
    return helpers.createNode("image", { src: token.href, alt: token.text, title: mp.titre || null, largeur: mp.largeur, place: mp.place });
  },
  renderMarkdown: (node) => {
    const a: Record<string, unknown> = node.attrs ?? {};
    const titre = ecrireMiseEnPage(String(a.title ?? ""), (a.largeur as number | null) ?? null, ((a.place as PlaceImage) ?? "centre"));
    const echapper = (s: string) => s.replace(/["\\]/g, "\\$&");
    return `![${String(a.alt ?? "").replace(/[[\]]/g, "")}](${String(a.src ?? "")}${titre ? ` "${echapper(titre)}"` : ""})`;
  },
  addNodeView() {
    return ({ node: depart, getPos, editor }) => {
      let node = depart;
      const fig = document.createElement("span");
      fig.className = "image-piece";
      const img = document.createElement("img");
      img.alt = node.attrs.alt ?? "";
      img.draggable = false;
      fig.append(img);

      // Poignées (coins bas) et mini-barre de placement, visibles quand l'image est sélectionnée.
      const poignees = (["g", "d"] as const).map((cote) => {
        const p = document.createElement("span");
        p.className = `poignee-image ${cote}`;
        p.setAttribute("aria-hidden", "true");
        p.contentEditable = "false";
        p.addEventListener("pointerdown", (e) => redimensionner(e, cote));
        fig.append(p);
        return p;
      });
      void poignees;
      const barre = document.createElement("span");
      barre.className = "barre-image";
      barre.contentEditable = "false";
      const boutons = PLACES.map((pl) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `place-${pl}`;
        b.setAttribute("aria-label", NOM_PLACE[pl]);
        b.dataset.tip = NOM_PLACE[pl];
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", () => maj({ place: pl }));
        barre.append(b);
        return b;
      });
      for (const [l, nom] of [[33, "Petite"], [60, "Moyenne"], [100, "Pleine largeur"]] as const) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "taille";
        b.textContent = nom.charAt(0);
        b.setAttribute("aria-label", `Taille : ${nom.toLowerCase()}`);
        b.dataset.tip = nom;
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", () => maj({ largeur: l === 100 ? null : l }));
        barre.append(b);
      }
      fig.append(barre);

      const appliquer = () => {
        const l = node.attrs.largeur as number | null;
        fig.style.width = l ? `${l}%` : "";
        fig.dataset.place = String(node.attrs.place ?? "centre");
        boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(PLACES[i] === fig.dataset.place)));
      };
      const maj = (attrs: Record<string, unknown>) => {
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (pos === undefined) return;
        editor.chain().setNodeSelection(pos).updateAttributes("image", attrs).run();
      };
      const redimensionner = (e: PointerEvent, cote: "g" | "d") => {
        e.preventDefault(); e.stopPropagation();
        const colonne = (fig.parentElement?.getBoundingClientRect().width || editor.view.dom.getBoundingClientRect().width) || 1;
        const depart = fig.getBoundingClientRect().width, x0 = e.clientX;
        let pct = (depart / colonne) * 100;
        const cible = e.target as HTMLElement;
        try { cible.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
        fig.classList.add("en-cours");
        const bouger = (m: PointerEvent) => {
          const dx = (m.clientX - x0) * (cote === "d" ? 1 : -1) * (fig.dataset.place === "centre" ? 2 : 1);
          pct = Math.max(15, Math.min(100, ((depart + dx) / colonne) * 100));
          fig.style.width = `${pct}%`;
        };
        const finir = () => {
          cible.removeEventListener("pointermove", bouger); cible.removeEventListener("pointerup", finir); cible.removeEventListener("pointercancel", finir);
          fig.classList.remove("en-cours");
          maj({ largeur: pct >= 98 ? null : Math.round(pct) });
        };
        cible.addEventListener("pointermove", bouger); cible.addEventListener("pointerup", finir); cible.addEventListener("pointercancel", finir);
      };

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
      appliquer();
      return {
        dom: fig,
        update: (n) => {
          if (n.type !== node.type || n.attrs.src !== node.attrs.src) return false;
          node = n; img.alt = n.attrs.alt ?? ""; appliquer();
          return true;
        },
        selectNode: () => fig.classList.add("choisie"),
        deselectNode: () => fig.classList.remove("choisie"),
        stopEvent: (e) => !!(e.target as Element | null)?.closest?.(".poignee-image, .barre-image"),
        ignoreMutation: () => true,
      };
    };
  },
}).configure({ inline: false, allowBase64: false });
