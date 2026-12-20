/**
 * Saisie rapide : une seule ligne, Grio comprend le reste.
 *
 *   « Rendre CER cyber jeudi 18h 2h »   → tâche, Cybersécurité, échéance jeudi 18:00, 2 h de travail
 *   « Basket mardi 19h-20h30 chaque semaine » → créneau hebdomadaire, Basket
 *
 * Règle simple et prévisible : une plage horaire (19h-20h30) ou une répétition
 * (« chaque semaine ») donne un **créneau** ; tout le reste est une **tâche**.
 * L'élève voit l'interprétation avant de valider et peut corriger chaque élément.
 */
import type { Espace, HeureLocale, Id } from "./model.js";
import { ajouterJours } from "./planning.js";

export interface SaisieAnalysee {
  genre: "tache" | "creneau";
  titre: string;
  espaceId?: Id;
  /** Tâche : date et heure limites (heure locale murale). */
  echeance?: { date: string; heure: HeureLocale };
  /** Tâche : travail estimé, en minutes. */
  dureeMinutes?: number;
  /** Créneau : jour et heures. */
  date?: string;
  debut?: HeureLocale;
  fin?: HeureLocale;
  hebdomadaire?: boolean;
}

export interface ContexteSaisie {
  /** Date civile locale du jour, « AAAA-MM-JJ ». */
  aujourdhui: string;
  /** Heure locale actuelle « HH:MM » (pour choisir entre aujourd'hui et demain). */
  heureActuelle?: HeureLocale;
  espaces: readonly Pick<Espace, "id" | "nom" | "archive">[];
}

const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const deux = (n: number) => String(n).padStart(2, "0");
const heure = (h: number, m = 0): HeureLocale => `${deux(h)}:${deux(m)}`;
const enMinutes = (hl: HeureLocale) => {
  const [h, m] = hl.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** 0 = lundi … 6 = dimanche, pour une date civile. */
function jourDeSemaine(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Prochaine date (aujourd'hui compris) qui tombe tel jour de la semaine. */
function prochain(aujourdhui: string, jour: number): string {
  return ajouterJours(aujourdhui, (jour - jourDeSemaine(aujourdhui) + 7) % 7);
}

export function analyserSaisie(texte: string, ctx: ContexteSaisie): SaisieAnalysee {
  // « 18 h », « 18 h 30 » (écriture courante, et ce que donne la dictée) → « 18h », « 18h30 ».
  let reste = ` ${texte.trim()} `.replace(/(\s\d{1,2})\s+h(?:\s*(\d{2}))?(?=\s|-|–)/gi, (_, h: string, m?: string) => `${h}h${m ?? ""}`);
  const retirer = (re: RegExp) => {
    reste = reste.replace(re, " ");
  };

  // 1. Répétition hebdomadaire : « chaque semaine », « toutes les semaines », « chaque mardi », « tous les mardis ».
  let hebdomadaire = false;
  let date: string | undefined;
  const reJours = JOURS.join("|");
  const rep = new RegExp(`\\s(chaque semaine|toutes les semaines|chaque (${reJours})|tous les (${reJours})s?)(?=\\s)`, "i").exec(reste);
  if (rep) {
    hebdomadaire = true;
    const j = (rep[2] ?? rep[3])?.toLowerCase();
    if (j) date = prochain(ctx.aujourdhui, JOURS.indexOf(j));
    retirer(new RegExp(rep[0].trim(), "i"));
  }

  // 2. Plage horaire : « 19h-20h30 », « de 9h à 11h », « 14:00–15:30 ».
  let debut: HeureLocale | undefined;
  let fin: HeureLocale | undefined;
  const plage = /\s(?:de\s+)?(\d{1,2})(?:[h:](\d{2})?)\s*(?:-|–|à|a)\s*(\d{1,2})(?:[h:](\d{2})?)?(?=\s)/i.exec(reste);
  if (plage) {
    debut = heure(Number(plage[1]), Number(plage[2] ?? 0));
    fin = heure(Number(plage[3]), Number(plage[4] ?? 0));
    retirer(new RegExp(plage[0].trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  }

  // 3. Jour : aujourd'hui, ce soir, demain, après-demain, un jour de la semaine, ou « 12/01 ».
  const norm = () => sansAccent(reste);
  if (!date) {
    const motsJour: Array<[RegExp, () => string]> = [
      [/\s(aujourd'hui|aujourdhui|ce soir|ce matin)(?=\s)/, () => ctx.aujourdhui],
      [/\sapres-demain(?=\s)/, () => ajouterJours(ctx.aujourdhui, 2)],
      [/\sdemain(?=\s)/, () => ajouterJours(ctx.aujourdhui, 1)],
    ];
    for (const [re, f] of motsJour) {
      const m = re.exec(norm());
      if (m) {
        date = f();
        reste = reste.slice(0, m.index) + " " + reste.slice(m.index + m[0].length);
        break;
      }
    }
  }
  if (!date) {
    const m = new RegExp(`\\s(${reJours})(?=\\s)`).exec(norm());
    if (m && m[1]) {
      date = prochain(ctx.aujourdhui, JOURS.indexOf(m[1]));
      reste = reste.slice(0, m.index) + " " + reste.slice(m.index + m[0].length);
    }
  }
  if (!date) {
    const m = /\s(\d{1,2})\/(\d{1,2})(?=\s)/.exec(reste);
    if (m) {
      const annee = Number(ctx.aujourdhui.slice(0, 4));
      let d = `${annee}-${deux(Number(m[2]))}-${deux(Number(m[1]))}`;
      if (d < ctx.aujourdhui) d = `${annee + 1}-${d.slice(5)}`;
      date = d;
      retirer(new RegExp(m[0].trim().replace("/", "\\/")));
    }
  }

  // 4. Durées explicites : « 45 min », « ~2h », « pendant 1h30 ».
  let dureeMinutes: number | undefined;
  const dureeMin = /\s(\d{1,3})\s?(?:min|minutes)(?=\s)/i.exec(reste);
  if (dureeMin) {
    dureeMinutes = Number(dureeMin[1]);
    retirer(new RegExp(dureeMin[0].trim(), "i"));
  }
  const dureeExplicite = /\s(?:~|≈|pendant\s+|environ\s+)(\d{1,2})h(\d{2})?(?=\s)/i.exec(reste);
  if (dureeExplicite && dureeMinutes === undefined) {
    dureeMinutes = Number(dureeExplicite[1]) * 60 + Number(dureeExplicite[2] ?? 0);
    retirer(new RegExp(dureeExplicite[0].trim().replace(/[~≈]/, "\\$&"), "i"));
  }

  // 5. Heures restantes : la première est une heure du jour, la suivante une durée.
  let heureSimple: HeureLocale | undefined;
  for (;;) {
    const m = /\s(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?=\s)/i.exec(reste);
    if (!m) break;
    const h = Number(m[1]);
    const mi = Number(m[2] ?? m[3] ?? 0);
    if (!heureSimple && !debut) heureSimple = heure(h, mi);
    else if (dureeMinutes === undefined) dureeMinutes = h * 60 + mi;
    reste = reste.slice(0, m.index) + " " + reste.slice(m.index + m[0].length);
  }

  // 6. Espace : un mot qui ressemble au nom d'une matière ou d'une activité (« cyber », « maths », « #basket »).
  let espaceId: Id | undefined;
  const actifs = ctx.espaces.filter((e) => !e.archive);
  const mots = reste.split(/\s+/).filter(Boolean);
  for (const brut of mots) {
    const mot = sansAccent(brut.replace(/^#/, "")).replace(/[^a-z0-9]/g, "");
    if (mot.length < 3) continue;
    const trouve = actifs.find((e) =>
      sansAccent(e.nom).split(/[^a-z0-9]+/).some((n) => {
        if (n.length < 3) return false;
        let p = 0;
        while (p < mot.length && p < n.length && mot[p] === n[p]) p++;
        return mot === n || (p >= Math.min(4, mot.length) && p / mot.length >= 0.8);
      }),
    );
    if (trouve) {
      espaceId = trouve.id;
      const sansMot = mots.filter((x) => x !== brut).join(" ");
      if (brut.startsWith("#") || nettoyer(sansMot)) reste = ` ${sansMot} `;
      else reste = ` ${mots.join(" ").replace(/#/g, "")} `;
      break;
    }
  }

  const titre = nettoyer(reste) || texte.trim();
  const genre: SaisieAnalysee["genre"] = debut || hebdomadaire ? "creneau" : "tache";
  const res: SaisieAnalysee = { genre, titre };
  if (espaceId) res.espaceId = espaceId;

  if (genre === "creneau") {
    res.date = date ?? ctx.aujourdhui;
    res.debut = debut ?? heureSimple ?? "18:00";
    const f = Math.min(enMinutes(res.debut) + (dureeMinutes ?? 60), 23 * 60 + 59);
    res.fin = fin ?? heure(Math.floor(f / 60), f % 60);
    if (hebdomadaire) res.hebdomadaire = true;
  } else {
    if (date || heureSimple) {
      let d = date ?? ctx.aujourdhui;
      const h = heureSimple ?? "23:59";
      if (!date && ctx.heureActuelle && h <= ctx.heureActuelle) d = ajouterJours(d, 1);
      res.echeance = { date: d, heure: h };
    }
    if (dureeMinutes !== undefined) res.dureeMinutes = dureeMinutes;
  }
  return res;
}

/** Retire les mots de liaison restés en bout de titre (« pour », « avant », « le »…). */
function nettoyer(s: string): string {
  let t = s.replace(/\s+/g, " ").trim();
  const liaisons = /(?:^|\s)(pour|avant|le|la|de|du|à|a|d'ici|pendant|environ|vers)$/i;
  // Ponctuation laissée en bout par une date retirée (souvent après une dictée : « …, vendredi »).
  const bout = /[\s,;:–-]+$/;
  while (liaisons.test(t) || bout.test(t)) t = t.replace(bout, "").replace(liaisons, "").trim();
  return t;
}
