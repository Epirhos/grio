/**
 * Export PNG d'une planche (J42) : dessin direct sur un canvas, sans capture du DOM.
 * Les sources gardent leur citation, leur auteur et leur adresse (crédits visibles sur l'image).
 */
import { boiteObjet, bornesPlanche, cheminTrace, segmentFleche, type ObjetPlanche, type Planche } from "@grio/core";
import { urlPiece } from "../pieces/pieces";

const MARGE = 40, ECHELLE = 2, COTE_MAX = 8192;
export const TEINTES = ["--subject-amber", "--subject-green", "--subject-blue", "--subject-rose"] as const;

/** Résout une valeur CSS (variable, color-mix) en couleur utilisable par le canvas. */
function couleur(css: string): string {
  const el = document.createElement("span");
  el.style.color = css;
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  return c;
}

function lignes(ctx: CanvasRenderingContext2D, texte: string, largeur: number): string[] {
  const res: string[] = [];
  for (const para of texte.split("\n")) {
    let l = "";
    for (const mot of para.split(/\s+/)) {
      const essai = l ? `${l} ${mot}` : mot;
      if (ctx.measureText(essai).width > largeur && l) { res.push(l); l = mot; } else l = essai;
    }
    res.push(l);
  }
  return res;
}

function chargerImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; });
}

export async function plancheEnPng(p: Planche, titre: (id: string) => string): Promise<Uint8Array | null> {
  const b = bornesPlanche(p);
  if (!b) return null;
  const k = Math.min(ECHELLE, COTE_MAX / (b.l + 2 * MARGE), COTE_MAX / (b.h + 2 * MARGE));
  const toile = document.createElement("canvas");
  toile.width = Math.ceil((b.l + 2 * MARGE) * k); toile.height = Math.ceil((b.h + 2 * MARGE) * k);
  const ctx = toile.getContext("2d");
  if (!ctx) return null;
  const C = {
    fond: couleur("var(--bg)"), texte: couleur("var(--text)"), texte2: couleur("var(--text-2)"), trait: couleur("var(--separator)"),
    encre: couleur("var(--ink)"), surface: couleur("var(--surface)"), accent: couleur("var(--accent)"),
    teintes: TEINTES.map((t) => couleur(`color-mix(in srgb, var(${t}) 24%, var(--bg))`)),
  };
  const police = getComputedStyle(document.documentElement).getPropertyValue("--font").trim() || "sans-serif";
  ctx.scale(k, k);
  ctx.translate(MARGE - b.x, MARGE - b.y);
  ctx.fillStyle = C.fond; ctx.fillRect(b.x - MARGE, b.y - MARGE, b.l + 2 * MARGE, b.h + 2 * MARGE);
  ctx.textBaseline = "top";

  // Flèches sous les objets.
  ctx.strokeStyle = C.texte2; ctx.fillStyle = C.texte2; ctx.lineWidth = 1.5;
  for (const f of p.fleches) {
    const s = segmentFleche(p, f);
    if (!s) continue;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
    ctx.beginPath(); ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(s.x2 - 10 * Math.cos(a - 0.4), s.y2 - 10 * Math.sin(a - 0.4));
    ctx.lineTo(s.x2 - 10 * Math.cos(a + 0.4), s.y2 - 10 * Math.sin(a + 0.4));
    ctx.closePath(); ctx.fill();
  }

  const carte = (o: ObjetPlanche, fond: string, bord: boolean) => {
    const r = boiteObjet(o);
    ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.l, r.h, 8); ctx.fill();
    if (bord) { ctx.strokeStyle = C.trait; ctx.lineWidth = 1; ctx.stroke(); }
    return r;
  };
  const ecrire = (t: string, x: number, y: number, l: number, taille: number, c: string, max = 99) => {
    ctx.font = `${taille}px ${police}`; ctx.fillStyle = c;
    lignes(ctx, t, l).slice(0, max).forEach((ligne, i) => ctx.fillText(ligne, x, y + i * (taille + 7)));
  };

  for (const o of p.objets) {
    if (o.type === "texte") ecrire(o.texte, o.x + 8, o.y + 8, o.l - 16, 15, C.texte);
    else if (o.type === "postit") { const r = carte(o, C.teintes[o.teinte] ?? C.surface, false); ecrire(o.texte, r.x + 14, r.y + 14, r.l - 28, 15, C.texte); }
    else if (o.type === "source") {
      const r = carte(o, C.fond, true);
      ecrire(`« ${o.citation} »`, r.x + 14, r.y + 12, r.l - 28, 14, C.texte, 6);
      ecrire(`${o.auteur ? `${o.auteur} · ` : ""}${o.url}`, r.x + 14, r.y + r.h - 24, r.l - 28, 12, C.texte2, 1);
    } else if (o.type === "renvoi") { const r = carte(o, C.surface, false); ecrire(`→ ${titre(o.cible.id)}`, r.x + 14, r.y + 17, r.l - 28, 15, C.accent, 1); }
    else if (o.type === "image") {
      const img = await chargerImage(await urlPiece(o.pieceId).catch(() => ""));
      if (img) ctx.drawImage(img, o.x, o.y, o.l, o.h);
      if (o.legende) ecrire(o.legende, o.x, o.y + o.h + 6, o.l, 12, C.texte2, 1);
    }
  }
  ctx.fillStyle = C.encre;
  for (const o of p.objets) if (o.type === "trace") ctx.fill(new Path2D(cheminTrace(o)));

  const blob = await new Promise<Blob | null>((r) => toile.toBlob(r, "image/png"));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}
