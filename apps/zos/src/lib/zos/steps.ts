/** Les 10 étapes « Du clic à la commande » (v3). Les 3 premières = le diagnostic, réellement fait ; « C'est fait » sur le point n° 1 coche l'étape 4. */
export const POINT_ONE_STEP = 4;
export const STEPS = [
  { key: 1, label: 'Diagnostic : pub et visibilité', locked: true },
  { key: 2, label: 'Diagnostic : la boutique sur téléphone', locked: true },
  { key: 3, label: 'Diagnostic : ce que vous mesurez', locked: true },
  { key: 4, label: 'Faire le test du point n° 1', locked: false },
  { key: 5, label: 'Faire le test du point n° 2', locked: false },
  { key: 6, label: 'Faire le test du point n° 3', locked: false },
  { key: 7, label: 'Relever vos chiffres de départ (visites, paniers, commandes, sur 4 semaines)', locked: false },
  { key: 8, label: 'Passer la fiche « Votre boutique est-elle en règle ? »', locked: false },
  { key: 9, label: 'Corriger le point qui coûte le plus', locked: false },
  { key: 10, label: 'Remesurer, 6 à 8 semaines plus tard', locked: false },
] as const;

export type StepKey = (typeof STEPS)[number]['key'];
export const LOCKED_STEP_KEYS: readonly number[] = STEPS.filter((s) => s.locked).map((s) => s.key);

export interface StepState {
  key: number;
  label: string;
  locked: boolean;
  done: boolean;
  doneAt: string | null;
}

export type StepToggleError = 'unknown_step' | 'locked_step';

export function validateStepToggle(key: number): StepToggleError | null {
  if (!Number.isInteger(key) || !STEPS.some((s) => s.key === key)) return 'unknown_step';
  if (LOCKED_STEP_KEYS.includes(key)) return 'locked_step';
  return null;
}

/** Fusionne l'état persisté (étapes 4–10) avec les 3 étapes verrouillées toujours faites. */
export function buildProgress(done: ReadonlyMap<number, Date>, diagnosticAt: Date): { steps: StepState[]; doneCount: number } {
  const steps = STEPS.map((s) => {
    const at = s.locked ? diagnosticAt : done.get(s.key) ?? null;
    return { key: s.key, label: s.label, locked: s.locked, done: at !== null, doneAt: at ? at.toISOString() : null };
  });
  return { steps, doneCount: steps.filter((s) => s.done).length };
}
