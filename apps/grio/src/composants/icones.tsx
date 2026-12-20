/**
 * Icônes d'espace (J43, ADR 0040) : une liste fermée de pictogrammes sobres, chacun avec un nom français.
 * L'icône accompagne toujours le nom de l'espace, elle ne le remplace jamais.
 */
import {
  Atom, Bike, BookOpen, Brain, Briefcase, Brush, Calculator, Camera, Clapperboard, Code, Coffee, Cpu, Dna, Drama, Dumbbell,
  Feather, FlaskConical, Footprints, Gamepad2, Globe, Guitar, Hammer, Heart, Landmark, Languages, Leaf, Library, Lightbulb,
  Mic, Microscope, Mountain, Music, Newspaper, NotebookPen, Palette, PenTool, Plane, Rocket, Scale, Shield, Sigma, Sprout,
  Star, Telescope, Trophy, Users, Utensils, Video, Volleyball, Waves, type LucideIcon,
} from "lucide-react";

export const ICONES: ReadonlyArray<{ id: string; nom: string; C: LucideIcon }> = [
  { id: "sigma", nom: "Maths", C: Sigma }, { id: "calculator", nom: "Calcul", C: Calculator }, { id: "atom", nom: "Physique", C: Atom },
  { id: "flask-conical", nom: "Chimie", C: FlaskConical }, { id: "dna", nom: "Biologie", C: Dna }, { id: "microscope", nom: "Sciences", C: Microscope },
  { id: "telescope", nom: "Astronomie", C: Telescope }, { id: "leaf", nom: "Nature", C: Leaf }, { id: "globe", nom: "Géographie", C: Globe },
  { id: "landmark", nom: "Histoire", C: Landmark }, { id: "scale", nom: "Droit", C: Scale }, { id: "languages", nom: "Langues", C: Languages },
  { id: "book-open", nom: "Lecture", C: BookOpen }, { id: "library", nom: "Bibliothèque", C: Library }, { id: "feather", nom: "Écriture", C: Feather },
  { id: "newspaper", nom: "Presse", C: Newspaper }, { id: "brain", nom: "Philosophie", C: Brain }, { id: "code", nom: "Code", C: Code },
  { id: "cpu", nom: "Informatique", C: Cpu }, { id: "shield", nom: "Cybersécurité", C: Shield }, { id: "briefcase", nom: "Économie", C: Briefcase },
  { id: "palette", nom: "Arts", C: Palette }, { id: "pen-tool", nom: "Design", C: PenTool }, { id: "brush", nom: "Peinture", C: Brush },
  { id: "camera", nom: "Photo", C: Camera }, { id: "video", nom: "Vidéo", C: Video }, { id: "clapperboard", nom: "Cinéma", C: Clapperboard },
  { id: "drama", nom: "Théâtre", C: Drama }, { id: "music", nom: "Musique", C: Music }, { id: "guitar", nom: "Guitare", C: Guitar },
  { id: "mic", nom: "Chant, podcast", C: Mic }, { id: "dumbbell", nom: "Musculation", C: Dumbbell }, { id: "volleyball", nom: "Sport collectif", C: Volleyball },
  { id: "bike", nom: "Vélo", C: Bike }, { id: "footprints", nom: "Course", C: Footprints }, { id: "mountain", nom: "Montagne", C: Mountain },
  { id: "waves", nom: "Natation", C: Waves }, { id: "trophy", nom: "Compétition", C: Trophy }, { id: "gamepad-2", nom: "Jeu vidéo", C: Gamepad2 },
  { id: "users", nom: "Association", C: Users }, { id: "heart", nom: "Bénévolat", C: Heart }, { id: "rocket", nom: "Projet", C: Rocket },
  { id: "lightbulb", nom: "Idées", C: Lightbulb }, { id: "hammer", nom: "Bricolage", C: Hammer }, { id: "sprout", nom: "Jardin", C: Sprout },
  { id: "utensils", nom: "Cuisine", C: Utensils }, { id: "plane", nom: "Voyage", C: Plane }, { id: "coffee", nom: "Pause", C: Coffee },
  { id: "star", nom: "Favori", C: Star }, { id: "notebook-pen", nom: "Carnet", C: NotebookPen },
];

const PAR_ID = new Map(ICONES.map((i) => [i.id, i]));
export const iconeDe = (id: string | undefined) => (id ? PAR_ID.get(id) : undefined);

/** Icône décorative à côté du nom (le nom porte le sens ; l'icône est masquée aux lecteurs d'écran). */
export function IconeEspace({ id, className = "ico icone-espace" }: { id: string | undefined; className?: string }) {
  const i = iconeDe(id);
  return i ? <i.C className={className} aria-hidden="true" /> : null;
}
