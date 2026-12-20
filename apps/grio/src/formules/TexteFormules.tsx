/**
 * Texte court (question, réponse de carte) avec ses formules rendues (J18).
 * Rendu par `katex.render` dans un nœud dédié ; le reste reste du texte React (échappé).
 */
import { memo, useEffect, useRef } from "react";
import katex from "katex";
import { blocFormule, formuleEnTete } from "@grio/core";
import { OPTIONS_KATEX } from "./extension";

function Formule({ latex, bloc }: { latex: string; bloc: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (ref.current) katex.render(latex, ref.current, { ...OPTIONS_KATEX, displayMode: bloc }); }, [latex, bloc]);
  return <span ref={ref} className={bloc ? "formule bloc" : "formule"} />;
}

export function morceaux(texte: string): Array<{ texte: string } | { latex: string; bloc: boolean }> {
  const res: Array<{ texte: string } | { latex: string; bloc: boolean }> = [];
  let tampon = "";
  for (let i = 0; i < texte.length;) {
    if (texte[i] === "$" && texte[i - 1] !== "\\") {
      const reste = texte.slice(i);
      const b = reste.startsWith("$$") ? blocFormule(reste) : null;
      const f = b ?? formuleEnTete(reste);
      if (f) {
        if (tampon) { res.push({ texte: tampon }); tampon = ""; }
        res.push({ latex: f.latex, bloc: !!b });
        i += f.raw.length;
        continue;
      }
    }
    tampon += texte[i];
    i++;
  }
  if (tampon) res.push({ texte: tampon });
  return res;
}

export const TexteFormules = memo(function TexteFormules({ texte }: { texte: string }) {
  if (!texte.includes("$")) return <>{texte}</>;
  return <>{morceaux(texte).map((m, i) => ("texte" in m ? <span key={i}>{m.texte}</span> : <Formule key={i} latex={m.latex} bloc={m.bloc} />))}</>;
});
