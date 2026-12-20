/**
 * Atelier « Chez moi » (J43, ADR 0040) : toute la personnalisation sur un écran, avec un aperçu en direct.
 * On personnalise la surface et ce qui se voit ; jamais la structure (logo, nom, navigation, sens des couleurs).
 */
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, X } from "lucide-react";
import {
  AFFICHAGE_PAR_DEFAUT, ENCRES, IDENTITE_PAR_DEFAUT, LIMITES, NOM_SECTION, PAPIERS_DEFAUT, TEINTES, encreDe, sectionsAccueil,
  type Affichage, type Identite, type Intensite, type SectionAccueil,
} from "@grio/core";
import { useEtat } from "../etat/magasin";
import { estSombre } from "../etat/apparence";
import { ChoixAmbiance, useApparence } from "./Apparence";
import { Trame } from "./Trame";
import { DessinTampon, PadTampon } from "./Tampon";
import { salutation } from "./Couverture";

const NOMS_PAPIER: Record<Identite["papier"], string> = { blanc: "Blanc", ligne: "Ligné", quadrille: "Quadrillé", pointille: "Pointillé", seyes: "Seyès" };
const INTENSITES: Array<[Intensite, string]> = [["sobre", "Sobre"], ["marquee", "Marquée"], ["vive", "Vive"]];
const SECTIONS = [
  ["couverture", "Ma couverture"], ["trame", "Ma trame"], ["couleurs", "Mes couleurs"], ["confort", "Mon confort"], ["accueil", "Mon accueil"],
] as const;

function Apercu({ identite, affichage }: { identite: Identite; affichage: Affichage }) {
  return (
    <div className="apercu-atelier" aria-hidden="true">
      <div className="mini-laterale">
        <div className="mini-trame"><Trame identite={identite} affichage={affichage} cellule={2} /></div>
        <span className="mini-ligne active" />
        <span className="mini-ligne" />
        <span className="mini-ligne" />
        <span className="mini-ligne courte" />
      </div>
      <div className="mini-page">
        <div className="mini-couverture">
          <div className="tissu"><Trame identite={identite} affichage={affichage} cellule={3} /></div>
          <div className="mini-etiquette">
            <b>{salutation()}{identite.prenom ? `, ${identite.prenom}` : ""}</b>
            {identite.devise && <span>{identite.devise}</span>}
          </div>
          {identite.tampon && <DessinTampon d={identite.tampon} />}
        </div>
        <div className="mini-carte"><span className="mini-bouton" /><span className="mini-texte" /></div>
        <div className="mini-carte"><span className="mini-texte" /><span className="mini-texte court" /></div>
      </div>
    </div>
  );
}

function Champ({ etiquette, valeur, max, changer, aide }: { etiquette: string; valeur: string | undefined; max: number; changer: (v: string) => void; aide?: string }) {
  const [v, setV] = useState(valeur ?? "");
  useEffect(() => setV(valeur ?? ""), [valeur]);
  return (
    <label className="champ">
      {etiquette}
      <input value={v} maxLength={max} onChange={(e) => setV(e.target.value)} onBlur={() => v.trim() !== (valeur ?? "") && changer(v)}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      {aide && <span className="t3">{aide}</span>}
    </label>
  );
}

function EditeurAccueil({ sections, changer }: { sections: SectionAccueil[]; changer: (s: SectionAccueil[]) => void }) {
  const deplacer = (i: number, d: -1 | 1) => { const s = [...sections]; [s[i], s[i + d]] = [s[i + d]!, s[i]!]; changer(s); };
  return (
    <ol className="editeur-accueil">
      {sections.map((s, i) => (
        <li key={s.id} className={s.visible ? "" : "masquee"}>
          <button className="btn icone discret" aria-pressed={s.visible} aria-label={s.visible ? `Masquer « ${NOM_SECTION[s.id]} »` : `Afficher « ${NOM_SECTION[s.id]} »`}
            onClick={() => changer(sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)))}>
            {s.visible ? <Eye className="ico" /> : <EyeOff className="ico" />}
          </button>
          <input aria-label={`Nom de la section « ${NOM_SECTION[s.id]} »`} placeholder={NOM_SECTION[s.id]} defaultValue={s.nom ?? ""} maxLength={LIMITES.nomSection}
            onBlur={(e) => { const nom = e.target.value.trim(); if (nom !== (s.nom ?? "")) changer(sections.map((x) => (x.id === s.id ? (nom ? { ...x, nom } : { id: x.id, visible: x.visible }) : x))); }} />
          <button className="btn icone discret" disabled={i === 0} aria-label={`Monter « ${NOM_SECTION[s.id]} »`} onClick={() => deplacer(i, -1)}><ArrowUp className="ico" /></button>
          <button className="btn icone discret" disabled={i === sections.length - 1} aria-label={`Descendre « ${NOM_SECTION[s.id]} »`} onClick={() => deplacer(i, 1)}><ArrowDown className="ico" /></button>
        </li>
      ))}
    </ol>
  );
}

export function Atelier({ section, fermer }: { section?: string | undefined; fermer: () => void }) {
  const { envoyer } = useEtat();
  const { identite, affichage } = useApparence();
  const [pad, setPad] = useState(false);
  const corps = useRef<HTMLDivElement>(null);
  const ident = (modif: Partial<Omit<Identite, "modifieLe">>) => envoyer({ type: "identite", modif, maintenant: new Date().toISOString() });
  const aff = (modif: Partial<Affichage>) => envoyer({ type: "affichage", modif });
  const sombre = estSombre(affichage);
  const taille = affichage.taille ?? "systeme";

  useEffect(() => { if (section) corps.current?.querySelector(`#atelier-${section}`)?.scrollIntoView({ block: "start" }); }, [section]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !pad) { e.preventDefault(); e.stopImmediatePropagation(); fermer(); } };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [fermer, pad]);

  return (
    <div className="atelier" role="dialog" aria-modal="true" aria-label="Atelier Chez moi">
      <header className="barre-atelier">
        <h2>Chez moi</h2>
        <nav aria-label="Parties de l'atelier">{SECTIONS.map(([id, nom]) => <a key={id} href={`#atelier-${id}`} onClick={(e) => { e.preventDefault(); corps.current?.querySelector(`#atelier-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{nom}</a>)}</nav>
        <button className="btn icone discret" onClick={fermer} aria-label="Fermer l'atelier"><X className="ico" /></button>
      </header>
      <div className="corps-atelier">
        <div className="colonne-apercu">
          <Apercu identite={identite} affichage={affichage} />
          <p className="t3">Aperçu en direct. Tout s'applique tout de suite ; « Rétablir » en bas remet l'apparence d'origine.</p>
        </div>
        <div className="reglages-atelier" ref={corps}>
          <section id="atelier-couverture">
            <h3>Ma couverture</h3>
            <Champ etiquette="Prénom ou surnom (facultatif)" valeur={identite.prenom} max={LIMITES.prenom} changer={(v) => ident({ prenom: v })}
              aide="Affiché seulement sur tes appareils. Jamais transmis à un assistant IA. Laisse vide pour l'effacer." />
            <Champ etiquette="Devise (facultatif)" valeur={identite.devise} max={LIMITES.devise} changer={(v) => ident({ devise: v })} aide="Une phrase qui te motive, sous ton prénom." />
            <span className="sous-etiquette">Mon tampon</span>
            {pad ? (
              <PadTampon initial={identite.tampon} annuler={() => setPad(false)} valider={(d) => { setPad(false); ident({ tampon: d ?? "" }); }} />
            ) : (
              <div className="ligne-tampon">
                {identite.tampon ? <span className="cadre-tampon"><DessinTampon d={identite.tampon} /></span> : <span className="t3">Aucun tampon.</span>}
                <button className="btn" onClick={() => setPad(true)}>{identite.tampon ? "Redessiner" : "Dessiner mon tampon"}</button>
                {identite.tampon && <button className="btn discret" onClick={() => ident({ tampon: "" })}>Retirer</button>}
              </div>
            )}
          </section>

          <section id="atelier-trame">
            <h3>Ma trame</h3>
            <div className="carte-trame grande"><Trame identite={identite} affichage={affichage} cellule={4} /></div>
            <div className="ligne-boutons">
              <button className="btn" onClick={() => ident({ graine: 1 + Math.floor(Math.random() * 2_000_000_000) })}>Tisser une autre</button>
              <label className="case"><input type="checkbox" checked={!!identite.trameCalme} onChange={(e) => ident({ trameCalme: e.target.checked })} />Trame calme</label>
            </div>
            <span className="sous-etiquette">Seconde couleur des fils</span>
            <div className="encres" role="radiogroup" aria-label="Seconde couleur de la trame">
              <button role="radio" aria-checked={!identite.seconde} aria-label="Aucune : l'encre adoucie" title="Aucune" className="aucune" onClick={() => ident({ seconde: "" })}><span /></button>
              {ENCRES.filter((e) => e.id !== identite.encre).map((e) => (
                <button key={e.id} role="radio" aria-checked={identite.seconde === e.id} aria-label={e.nom} title={e.nom} onClick={() => ident({ seconde: e.id })}>
                  <span style={{ background: sombre ? e.sombre.accent : e.clair.accent }} />
                </button>
              ))}
            </div>
            <span className="sous-etiquette">Ambiances prêtes</span>
            <ChoixAmbiance />
          </section>

          <section id="atelier-couleurs">
            <h3>Mes couleurs</h3>
            <span className="sous-etiquette">Encre</span>
            <div className="encres grandes" role="radiogroup" aria-label="Encre">
              {ENCRES.map((e) => (
                <button key={e.id} role="radio" aria-checked={identite.encre === e.id} aria-label={e.nom} title={e.nom} onClick={() => ident({ encre: e.id, ...(identite.seconde === e.id ? { seconde: "" } : {}) })}>
                  <span style={{ background: sombre ? e.sombre.accent : e.clair.accent }} />
                </button>
              ))}
              <span className="t3 nom-encre">{encreDe(identite.encre).nom}</span>
            </div>
            <span className="sous-etiquette">Présence de l'encre</span>
            <div className="segments petit" role="radiogroup" aria-label="Présence de l'encre">
              {INTENSITES.map(([id, nom]) => <button key={id} role="radio" aria-checked={(identite.intensite ?? "marquee") === id} onClick={() => ident({ intensite: id })}>{nom}</button>)}
            </div>
            <span className="sous-etiquette">Thème (cet appareil)</span>
            <div className="segments petit" role="group" aria-label="Thème">
              {(["clair", "sombre", "auto"] as const).map((t) => <button key={t} aria-pressed={affichage.theme === t} onClick={() => aff({ theme: t })}>{t === "auto" ? "Automatique" : t === "clair" ? "Clair" : "Sombre"}</button>)}
            </div>
            <span className="sous-etiquette">Teinte des surfaces (cet appareil)</span>
            <div className="segments petit" role="group" aria-label="Teinte des surfaces">
              {TEINTES.map((t) => <button key={t.id} aria-pressed={affichage.teinte === t.id} onClick={() => aff({ teinte: t.id })}>{t.nom}</button>)}
            </div>
          </section>

          <section id="atelier-confort">
            <h3>Mon confort</h3>
            <span className="sous-etiquette">Taille du texte (cet appareil)</span>
            <div className="ligne-boutons">
              <label className="case"><input type="checkbox" checked={taille === "systeme"} onChange={(e) => aff({ taille: e.target.checked ? "systeme" : 100 })} />Suivre le réglage de l'appareil</label>
              {taille !== "systeme" && (
                <label className="curseur">
                  <input type="range" min={90} max={125} step={5} value={taille} onChange={(e) => aff({ taille: Number(e.target.value) })} aria-label="Taille du texte" />
                  <output>{taille} %</output>
                </label>
              )}
            </div>
            <span className="sous-etiquette">Densité (cet appareil)</span>
            <div className="segments petit" role="radiogroup" aria-label="Densité">
              {([["aeree", "Aérée"], ["compacte", "Compacte"]] as const).map(([id, nom]) => <button key={id} role="radio" aria-checked={(affichage.densite ?? "aeree") === id} onClick={() => aff({ densite: id })}>{nom}</button>)}
            </div>
            <span className="sous-etiquette">Police des notes</span>
            <div className="polices" role="radiogroup" aria-label="Police des notes">
              {([["inter", "Inter", "Par défaut"], ["literata", "Literata", "Lecture longue"], ["lexend", "Lexend", "Lisibilité accrue"]] as const).map(([id, nom, aide]) => (
                <button key={id} role="radio" aria-checked={identite.police === id} className={`police-${id}`} onClick={() => ident({ police: id })}>
                  <span className="exemple">Aa</span><span><b>{nom}</b><span className="t3">{aide}</span></span>
                </button>
              ))}
            </div>
            <span className="sous-etiquette">Papier des nouveaux dessins</span>
            <div className="segments petit" role="group" aria-label="Papier par défaut">
              {PAPIERS_DEFAUT.map((p) => <button key={p} aria-pressed={identite.papier === p} onClick={() => ident({ papier: p })}>{NOMS_PAPIER[p]}</button>)}
            </div>
          </section>

          <section id="atelier-accueil">
            <h3>Mon accueil</h3>
            <p className="t3">Choisis ce qu'Aujourd'hui affiche, dans quel ordre, et renomme les sections à ta façon.</p>
            <EditeurAccueil sections={sectionsAccueil(identite)} changer={(s) => ident({ accueil: s })} />
          </section>

          <button className="btn discret retablir" onClick={() => {
            envoyer({ type: "identite", modif: { encre: IDENTITE_PAR_DEFAUT.encre, police: IDENTITE_PAR_DEFAUT.police, papier: IDENTITE_PAR_DEFAUT.papier, graine: IDENTITE_PAR_DEFAUT.graine, intensite: "marquee", trameCalme: false, seconde: "" }, maintenant: new Date().toISOString() });
            envoyer({ type: "affichage", modif: { ...AFFICHAGE_PAR_DEFAUT, taille: "systeme", densite: "aeree" } });
          }}>Rétablir l'apparence par défaut (prénom, devise, tampon et accueil gardés)</button>
        </div>
      </div>
    </div>
  );
}
