import type { Constat, FicheNumber } from './constats';
import { DAY_MS } from './time';

/**
 * Séquence de 4 fiches espacées (orchestration v3 §2.4), annoncée à la capture :
 * J0 fiche du point n° 1, J+2 point n° 2, J+4 point n° 3, J+7 « Votre boutique est-elle en règle ? ».
 * Ce module ne fait que planifier : aucun envoi n'est déclenché ici.
 */
export const FICHE_TITLES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Aligner la pub et sa page',
  2: 'Retirer les freins du panier sur téléphone',
  3: 'Savoir ce que rapporte 1 € de pub',
  4: 'Votre boutique est-elle en règle ?',
};

export const SEQUENCE_DAYS = [0, 2, 4, 7] as const;
export const SEQUENCE_ANNOUNCE = 'Votre rapport tout de suite, puis une fiche tous les 2 jours, 4 en tout. Un clic pour arrêter.';
export const FICHE_SIGNOFF = 'Bloqué sur une étape ? Répondez à ce mail avec une capture d’écran : je regarde moi-même.';

export interface PlannedFiche {
  day: (typeof SEQUENCE_DAYS)[number];
  at: string;
  fiche: 1 | 2 | 3 | 4;
  title: string;
  /** Point du tableau de bord qui a fait choisir cette fiche (null pour la fiche 4 ou un complément). */
  constatId: string | null;
}

/** Fiches 1–3 dans l'ordre des points (sans doublon, complétées dans l'ordre 1 → 3), puis la fiche 4 à J+7. */
export function planFiches(constats: readonly Constat[], start: Date): PlannedFiche[] {
  const chosen: { fiche: FicheNumber; constatId: string | null }[] = [];
  for (const c of constats) if (c.fiche && !chosen.some((x) => x.fiche === c.fiche)) chosen.push({ fiche: c.fiche, constatId: c.id });
  for (const f of [1, 2, 3] as const) if (!chosen.some((x) => x.fiche === f)) chosen.push({ fiche: f, constatId: null });
  const items = [...chosen.slice(0, 3), { fiche: 4 as const, constatId: null }];
  return items.map((it, i) => {
    const day = SEQUENCE_DAYS[i]!;
    return { day, at: new Date(start.getTime() + day * DAY_MS).toISOString(), fiche: it.fiche, title: FICHE_TITLES[it.fiche], constatId: it.constatId };
  });
}
