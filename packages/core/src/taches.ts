import type { Id, Tache } from "./model.js";

/** Avancement d'une tâche (0 à 1) d'après ses sous-tâches, récursivement. */
export function avancement(tacheId: Id, taches: readonly Tache[]): number {
  const enfants = taches.filter((t) => t.parentId === tacheId && t.etat !== "abandonne");
  if (enfants.length === 0) {
    const t = taches.find((x) => x.id === tacheId);
    return t?.etat === "fait" ? 1 : 0;
  }
  const somme = enfants.reduce((acc, e) => acc + avancement(e.id, taches), 0);
  return somme / enfants.length;
}

/** Une tâche est bloquée si une de ses dépendances n'est pas faite. */
export function estBloquee(tache: Tache, taches: readonly Tache[]): boolean {
  return tache.dependances.some((id) => taches.find((t) => t.id === id)?.etat !== "fait");
}
