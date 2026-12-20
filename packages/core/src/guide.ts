/**
 * Guide (J44, ADR 0041) : le catalogue des fonctionnalités, versionné avec l'app. Données pures, testées.
 * Chaque fiche dit à quoi ça sert, pourquoi ça marche, comment en trois étapes, et où l'essayer (dans la démo).
 */

/** Version de l'app décrite par ce guide (vérifiée par un test contre apps/grio/package.json). */
export const VERSION_GUIDE = "0.1.0";

export type Moment = "demarrer" | "notes" | "planifier" | "reviser" | "activites" | "planche" | "ia" | "donnees" | "chezmoi";
export const MOMENTS: Array<{ id: Moment; nom: string }> = [
  { id: "demarrer", nom: "Démarrer" },
  { id: "notes", nom: "Prendre des notes" },
  { id: "planifier", nom: "Planifier" },
  { id: "reviser", nom: "Réviser" },
  { id: "activites", nom: "Activités" },
  { id: "planche", nom: "Planche" },
  { id: "ia", nom: "Assistant IA" },
  { id: "donnees", nom: "Tes données" },
  { id: "chezmoi", nom: "Chez moi" },
];

/** Écran où l'essayer : nom de route de l'app (la démo s'y ouvre). */
export type VueGuide = "aujourdhui" | "classeur" | "notes" | "planning" | "reviser" | "taches" | "espace" | "note";

export interface Fiche {
  id: string;
  moment: Moment;
  titre: string;
  /** À quoi ça sert, en une phrase. */
  resume: string;
  /** Pourquoi ça marche (pédagogie, ergonomie), en une ou deux phrases. */
  pourquoi: string;
  /** Référence courte, quand une recherche appuie le « pourquoi ». */
  source?: string;
  /** Comment : exactement trois étapes. */
  etapes: [string, string, string];
  raccourci?: string;
  /** Vues où le bouton « ? » ouvre cette fiche en premier. */
  vues?: VueGuide[];
  /** Où l'essayer dans la démo. */
  essai?: VueGuide;
}

export const FICHES: Fiche[] = [
  {
    id: "aujourdhui", moment: "demarrer", titre: "Aujourd'hui", vues: ["aujourdhui"], essai: "aujourdhui",
    resume: "Ton point de départ : le prochain pas, ce qui est à rendre bientôt et ce qui t'attend ce soir.",
    pourquoi: "Commencer par une seule action concrète réduit l'hésitation au démarrage, premier frein à la productivité.",
    etapes: ["Ouvre Grio : Aujourd'hui s'affiche.", "Lis le « Prochain pas » et appuie sur « Commencer » pour lancer un focus.", "Masque, réordonne ou renomme les sections dans l'atelier « Chez moi »."],
  },
  {
    id: "focus", moment: "demarrer", titre: "Focus", vues: ["aujourdhui"], essai: "aujourdhui",
    resume: "Un temps de travail sans distraction (25 minutes par défaut), suivi d'une pause.",
    pourquoi: "Des sessions courtes et bornées entretiennent l'attention et rendent le travail plus facile à commencer.",
    source: "Technique Pomodoro (Cirillo) ; recherches sur les pauses et la vigilance.",
    etapes: ["Depuis Aujourd'hui ou un créneau, appuie sur « Commencer · focus ».", "Note une idée qui passe dans « Mettre de côté » au lieu de changer de tâche.", "À la fin, Grio garde la trace de « où tu en étais »."],
  },
  {
    id: "capture", moment: "demarrer", titre: "Ajouter une tâche ou un créneau", vues: ["aujourdhui", "taches"], essai: "aujourdhui",
    resume: "Une ligne suffit : « DM physique pour vendredi 1 h » devient une tâche datée et estimée.",
    pourquoi: "Sortir une tâche de sa tête libère la mémoire de travail ; la noter tout de suite évite de l'oublier.",
    etapes: ["Appuie sur « Tâche ou créneau » (Ctrl Maj N).", "Écris naturellement : quoi, quand, combien de temps.", "Valide : la tâche attend d'être placée dans le Planning."],
    raccourci: "Ctrl Maj N",
  },
  {
    id: "compagnon", moment: "demarrer", titre: "Le compagnon (ordinateur)", vues: ["aujourdhui"],
    resume: "Une petite fenêtre toujours visible : ton prochain pas, le minuteur de focus et une capture, pendant que tu travailles ailleurs.",
    pourquoi: "Garder l'intention sous les yeux évite de revenir chercher quoi faire ; noter une idée sans changer de fenêtre protège la concentration.",
    etapes: ["Réglages › Voix et compagnon : active « Afficher le compagnon ».", "Glisse-le où tu veux ; le tiret le replie en pastille qui montre les minutes restantes.", "Tape ou dicte une idée, Entrée : elle est gardée sans quitter ton travail."],
  },
  {
    id: "voix", moment: "notes", titre: "Dicter à la voix", vues: ["note", "notes", "aujourdhui"], essai: "notes",
    resume: "Le bouton micro écrit ce que tu dis dans une note, la capture ou le focus. Tu relis avant de valider.",
    pourquoi: "Dire une idée tout de suite est plus rapide que l'écrire ; relire le texte dicté évite les erreurs de transcription.",
    etapes: ["Touche le micro : sur téléphone, la dictée se fait sur l'appareil, hors ligne.", "Parle ; dis « virgule », « point à la ligne », « deux points » pour ponctuer. 8 s de silence arrêtent l'écoute.", "Relis et corrige : rien n'est enregistré tout seul. Sur ordinateur, Windows + H dicte sans rien envoyer depuis Grio."],
  },
  {
    id: "note", moment: "notes", titre: "Une note de cours", vues: ["note", "notes"], essai: "notes",
    resume: "L'action principale de Grio : écrire, au clavier ou au stylet, rangée dans son cours.",
    pourquoi: "Reformuler avec ses mots aide à comprendre et à retenir mieux que recopier mot à mot.",
    source: "Effet de génération (Slamecka et Graf, 1978).",
    etapes: ["Appuie sur « Nouvelle note » (Ctrl N).", "Écris ; la barre propose Lier, Question, Surligner, Écrire à la main, Formule…", "Range-la dans un cours : elle apparaît dans le Classeur."],
    raccourci: "Ctrl N",
  },
  {
    id: "liens", moment: "notes", titre: "Relier ses notes", vues: ["note", "notes"], essai: "notes",
    resume: "Tape [[ ou « Lier » pour relier une note à une autre ; chaque note montre qui renvoie vers elle.",
    pourquoi: "Relier une idée nouvelle à ce qu'on sait déjà renforce la mémoire et la compréhension.",
    source: "Élaboration et cartes conceptuelles (Novak).",
    etapes: ["Dans une note, tape [[ puis le titre d'une autre note.", "Choisis-la dans la liste (ou crée-la).", "En bas de la note, « Renvoient ici » liste les liens entrants."],
  },
  {
    id: "manuscrit", moment: "notes", titre: "Écrire à la main", vues: ["note"], essai: "notes",
    resume: "Un bloc d'encre dans la note : stylet, pression, gomme, lasso, papier ligné ou Seyès.",
    pourquoi: "Schémas, formules et flèches s'écrivent plus vite à la main ; le stylet reste prioritaire, le doigt fait défiler.",
    etapes: ["Dans une note, appuie sur « Écrire à la main ».", "Dessine au stylet ; la main posée ne trace rien.", "Change de papier ou efface avec la gomme ; tout est vectoriel."],
  },
  {
    id: "formes", moment: "notes", titre: "Formes parfaites", vues: ["note"], essai: "notes",
    resume: "Garde le trait appuyé une demi-seconde à la fin : Grio le redresse en trait, cercle, rectangle ou triangle.",
    pourquoi: "Un schéma propre se lit mieux, et ça marche aussi à la souris et au doigt, pas seulement au stylet.",
    etapes: ["Trace la forme à main levée, dans l'écriture à la main ou sur la planche.", "À la fin, ne lève pas : reste immobile un instant.", "La forme se redresse ; Ctrl Z rend le trait d'origine."],
  },
  {
    id: "tableur", moment: "notes", titre: "Tableaux qui calculent et graphiques", vues: ["note"], essai: "notes",
    resume: "Dans un tableau, « =SOMME(B2:B4) » calcule ; « Graphique » le dessine en barres, courbe, camembert ou nuage.",
    pourquoi: "Moyenne du trimestre, temps de travail, résultats de TP : le calcul et le dessin restent dans la note, à jour.",
    etapes: ["Insère un tableau ; la barre du tableau montre la cellule (B3).", "Tape = puis SOMME, MOYENNE, MIN, MAX, NB, SI ou ARRONDI.", "« Graphique » ajoute un graphique qui suit le tableau ; le crayon change son type."],
  },
  {
    id: "photo", moment: "notes", titre: "Photo d'un tableau ou d'une page", vues: ["note"], essai: "notes",
    resume: "Ajoute une photo ; son texte est reconnu sur l'appareil et devient cherchable.",
    pourquoi: "Garder la trace du tableau sans recopier laisse l'attention sur l'explication.",
    etapes: ["Dans une note, appuie sur « Photo ».", "Choisis ou prends la photo : elle est allégée et nettoyée de ses métadonnées.", "Le texte reconnu se cherche comme le reste."],
  },
  {
    id: "recherche", moment: "notes", titre: "Chercher partout", vues: ["notes"], essai: "notes",
    resume: "Ctrl K trouve une note par ses mots, ou par le sens si la recherche par le sens est activée.",
    pourquoi: "Retrouver vite une notion évite de la réécrire et encourage à la réutiliser.",
    etapes: ["Appuie sur Ctrl K.", "Tape quelques mots, même approximatifs.", "Entrée ouvre la note ; « Proche par le sens » montre le passage concerné."],
    raccourci: "Ctrl K",
  },
  {
    id: "planning", moment: "planifier", titre: "Planning", vues: ["planning"], essai: "planning",
    resume: "Ta semaine : cours, créneaux de travail et activités, avec des vues filtrées.",
    pourquoi: "Décider à l'avance quand et où on fera une tâche (« si… alors ») augmente nettement les chances de la faire.",
    source: "Intentions de mise en œuvre (Gollwitzer, 1999).",
    etapes: ["Ouvre Planning.", "Glisse une tâche dans un créneau libre, ou appuie dans la grille pour créer un créneau.", "Ajoute un « si… alors » : « si c'est mardi 18 h, alors je fais le DM »."],
  },
  {
    id: "taches", moment: "planifier", titre: "Tâches et échéances", vues: ["taches"], essai: "taches",
    resume: "Tout ce qui est à rendre, rangé par échéance, sans rouge ni reproche.",
    pourquoi: "Voir le temps nécessaire à côté de l'échéance aide à commencer assez tôt.",
    etapes: ["Ouvre « Toutes les tâches » depuis Aujourd'hui.", "Estime une durée : Grio indique ce qui reste à planifier.", "Coche quand c'est fait ; une tâche en retard se replace d'un geste."],
  },
  {
    id: "revue", moment: "planifier", titre: "Revue de la semaine", vues: ["aujourdhui"], essai: "aujourdhui",
    resume: "Quelques minutes le dimanche : ce qui est fait, ce qui est à replacer, la semaine qui vient.",
    pourquoi: "Faire le point régulièrement améliore l'autorégulation, clé de la réussite autonome.",
    source: "Autorégulation des apprentissages (Zimmerman).",
    etapes: ["La carte « Revue de la semaine » apparaît le jour choisi.", "Passe en revue, replace ou laisse tomber ce qui n'a pas été fait.", "Applique un modèle de semaine si tu en as un."],
  },
  {
    id: "reviser", moment: "reviser", titre: "Réviser avec des cartes", vues: ["reviser"], essai: "reviser",
    resume: "Les questions de tes notes deviennent des cartes, revues au bon moment.",
    pourquoi: "Se tester (récupération) et espacer les révisions font partie des méthodes les plus efficaces étudiées.",
    source: "Dunlosky et al. (2013) ; Roediger et Karpicke (2006).",
    etapes: ["Dans une note, marque une question avec « Question ».", "Ouvre Réviser : les cartes du jour t'attendent.", "Réponds de tête, puis dis honnêtement si c'était facile ou non."],
  },
  {
    id: "echauffement", moment: "reviser", titre: "Échauffement", vues: ["aujourdhui"], essai: "aujourdhui",
    resume: "Trois questions en deux minutes avant un cours, sans note.",
    pourquoi: "Réactiver ce qu'on sait avant d'apprendre la suite prépare le terrain.",
    etapes: ["Avant un cours, la carte « Échauffement » apparaît.", "Réponds aux trois questions.", "Rien n'est noté : c'est seulement pour te mettre en route."],
  },
  {
    id: "activites", moment: "activites", titre: "Activités et objectifs", vues: ["classeur", "espace"], essai: "classeur",
    resume: "Sport, écriture, asso, job : chaque activité a son espace et peut avoir un objectif par semaine.",
    pourquoi: "Un objectif modeste et mesurable entretient la motivation sans culpabiliser.",
    etapes: ["Dans le Classeur, onglet Activités, ajoute une activité.", "Fixe un objectif : séances, heures, mots ou publications.", "La barre montre l'avancée de la semaine."],
  },
  {
    id: "publications", moment: "activites", titre: "Publications", vues: ["espace"], essai: "classeur",
    resume: "Pour une chaîne ou un compte : de l'idée à la publication, un rang par compte.",
    pourquoi: "Voir où en est chaque idée évite les oublis et la panique de dernière minute.",
    etapes: ["Dans une activité, « ··· › Suivre des publications ».", "Ajoute une idée, puis fais-la avancer d'étape.", "Une publication datée apparaît dans le Planning."],
  },
  {
    id: "planche", moment: "planche", titre: "Planche", vues: ["note"], essai: "notes",
    resume: "Une surface libre attachée à une note : post-its, sources, renvois, flèches, stylet ; touche un élément pour changer sa couleur.",
    pourquoi: "Organiser les idées dans l'espace aide à voir les liens ; « Transformer en note » ramène l'essentiel au texte.",
    etapes: ["Dans une note, appuie sur « Planche ».", "Pose des post-its et relie-les avec la Flèche.", "« Transformer en note » ajoute tes idées à la note."],
  },
  {
    id: "sources", moment: "notes", titre: "Sources", vues: ["note"], essai: "notes",
    resume: "Ouvre une page web à côté de ta note, surligne et cite avec la référence.",
    pourquoi: "Garder la source avec la citation évite le plagiat involontaire et facilite la bibliographie.",
    etapes: ["Dans une note, appuie sur « Sources ».", "Ouvre une page, sélectionne un passage.", "Insère-le : la citation garde son adresse."],
  },
  {
    id: "ia", moment: "ia", titre: "Assistant IA (facultatif)", vues: ["note"], essai: "notes",
    resume: "Si tu le connectes, un assistant peut lire tes notes (sauf les privées) et proposer ; rien n'est écrit sans ton accord.",
    pourquoi: "L'IA aide à reformuler et à s'interroger ; garder la main sur chaque écriture préserve ton apprentissage.",
    etapes: ["Réglages › Assistant IA : choisis de connecter un assistant (local ou en ligne).", "Marque « Privée » une note à ne jamais transmettre.", "Chaque proposition de l'IA attend ta validation ; le journal montre chaque accès."],
  },
  {
    id: "donnees", moment: "donnees", titre: "Tes données restent chez toi", vues: [], essai: "aujourdhui",
    resume: "Tes notes sont des fichiers Markdown dans ton coffre, sur ton appareil ; aucun compte n'est nécessaire.",
    pourquoi: "Des fichiers ouverts se relisent dans dix ans, avec n'importe quel logiciel.",
    etapes: ["Écris : tout s'enregistre au fil de l'eau, sans bouton « Enregistrer ».", "Réglages › Transférer entre appareils crée une archive .grio chiffrée.", "Exporte une note ou un cours en PDF ou Markdown (bouton « Exporter »)."],
  },
  {
    id: "chezmoi", moment: "chezmoi", titre: "Chez moi", vues: ["aujourdhui"], essai: "aujourdhui",
    resume: "Ta couverture, ta trame, tes couleurs, ton confort et ton accueil.",
    pourquoi: "Un outil qu'on a fait sien est un outil qu'on ouvre plus volontiers.",
    etapes: ["Appuie sur le crayon de la couverture.", "Ajoute ton prénom, une devise, dessine ton tampon.", "Règle la présence de l'encre, la taille du texte et les sections d'Aujourd'hui."],
  },
];

export const RACCOURCIS: Array<{ touches: string; action: string }> = [
  { touches: "Ctrl N", action: "Nouvelle note" },
  { touches: "Ctrl Maj N", action: "Tâche ou créneau" },
  { touches: "Ctrl K", action: "Chercher partout" },
  { touches: "F1 ou Ctrl /", action: "Ouvrir le guide" },
  { touches: "[[", action: "Lier une autre note" },
  { touches: "Échap", action: "Fermer, quitter la lecture ou la planche" },
  { touches: "Ctrl Z", action: "Annuler" },
];
export const GESTES: Array<{ geste: string; action: string }> = [
  { geste: "Stylet", action: "Écrit et dessine ; la main posée ne trace rien" },
  { geste: "Doigt", action: "Fait défiler ; deux doigts zooment sur la planche" },
  { geste: "Bouton du stylet ou gomme", action: "Efface (la gomme a aussi un bouton visible)" },
  { geste: "Lasso", action: "Sélectionne des traits pour les déplacer" },
  { geste: "Garder appuyé en fin de trait", action: "Redresse la forme (trait, cercle, rectangle, triangle), à la souris, au doigt ou au stylet" },
];

const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Recherche simple : tous les mots de la requête doivent apparaître (accents et casse ignorés), titre d'abord. */
export function chercherFiches(requete: string, fiches: readonly Fiche[] = FICHES): Fiche[] {
  const mots = normaliser(requete).split(/\s+/).filter(Boolean);
  if (!mots.length) return [...fiches];
  const score = (f: Fiche) => {
    const titre = normaliser(f.titre), tout = normaliser([f.titre, f.resume, f.pourquoi, ...f.etapes, f.raccourci ?? ""].join(" "));
    if (!mots.every((m) => tout.includes(m))) return -1;
    return mots.filter((m) => titre.includes(m)).length;
  };
  return fiches.map((f) => ({ f, s: score(f) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s).map((x) => x.f);
}

/** Fiches d'une vue, pour le bouton « ? » ; à défaut, la fiche de démarrage. */
export function fichesDeVue(vue: VueGuide, fiches: readonly Fiche[] = FICHES): Fiche[] {
  const r = fiches.filter((f) => f.vues?.includes(vue));
  return r.length ? r : fiches.filter((f) => f.id === "aujourdhui");
}
