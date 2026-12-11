import { PILLARS, SCORED_QUESTIONS, pointsFor, type Pillar, type ScoredAnswers } from './questions';

export type Level = 'renforcer' | 'en_route' | 'solide' | 'non_note';

export interface PillarScore {
  pillar: Pillar;
  label: string;
  points: number;
  max: number;
  level: Level;
}

export interface Score {
  pillars: Record<Pillar, PillarScore>;
  total: number;
  totalMax: number;
  level: Level;
}

export const LEVEL_LABELS: Record<Level, string> = {
  solide: 'Solide',
  en_route: 'En route',
  renforcer: 'À renforcer',
  non_note: 'Non noté',
};

export const LEVEL_TEXTS: Record<Level, string> = {
  solide: 'Les bases sont là. Le gain se cache maintenant dans les détails : c’est le moment de mesurer avant de changer.',
  en_route: 'Une partie tient, une partie coince. Les constats ci-dessous disent laquelle.',
  renforcer: 'C’est souvent ici que se perdent les visiteurs qu’on a payés. Bonne nouvelle : les premiers gestes sont les moins chers.',
  non_note: 'Aucune question de cette étape ne vous concerne.',
};

export const SCORE_EXPLANATION =
  'Chaque question notée vaut 1 point si votre réponse est positive (« Oui », une pub qui mène à la fiche du produit ou à une page faite pour elle, une commande sur téléphone ce mois-ci). « Non » et « Je ne sais pas » valent 0 : si vous ne savez pas, c’est déjà une information. « Pas de pub » et « Pas vérifié » (pour les tests Google et ChatGPT) ne comptent pas : la question est retirée du calcul, et le maximum baisse d’autant. Les seuils : moins de 45 % = à renforcer, 45 à 74 % = en route, 75 % et plus = solide. Vos 3 points sont choisis en croisant vos réponses : d’abord les combinaisons qui en disent le plus (par exemple une pub qui mène à l’accueil sans seuil connu), puis un ordre fixe, du point qui fait perdre le plus de visiteurs déjà là à celui qui en fait gagner de nouveaux. Le score dit où vous en êtes sur ces 12 points, pas ce que vaut votre boutique.';

/** Seuils en entiers (pas d'arrondi) : < 45 % à renforcer, 45–74 % en route, ≥ 75 % solide. */
export function levelFor(points: number, max: number): Level {
  if (max <= 0) return 'non_note';
  if (points * 100 >= 75 * max) return 'solide';
  if (points * 100 >= 45 * max) return 'en_route';
  return 'renforcer';
}

/**
 * Recalcul serveur, formule transparente (Pack §3.2) :
 * maximum initial 4 par pilier ; réponse positive = +1 ; « Pas de pub » / « Pas vérifié » (selon la question) = max − 1 ;
 * réponse absente = 0 (comme « Non »).
 */
export function computeScore(answers: ScoredAnswers): Score {
  const acc: Record<Pillar, { points: number; max: number }> = {
    p1: { points: 0, max: 0 },
    p2: { points: 0, max: 0 },
    p3: { points: 0, max: 0 },
  };
  for (const q of SCORED_QUESTIONS) {
    const pts = pointsFor(q, answers[q.id]);
    if (pts === null) continue;
    acc[q.pillar].max += 1;
    acc[q.pillar].points += pts;
  }
  const pillars = Object.fromEntries(
    (Object.keys(acc) as Pillar[]).map((p) => [
      p,
      { pillar: p, label: PILLARS[p], points: acc[p].points, max: acc[p].max, level: levelFor(acc[p].points, acc[p].max) },
    ]),
  ) as Record<Pillar, PillarScore>;
  const total = acc.p1.points + acc.p2.points + acc.p3.points;
  const totalMax = acc.p1.max + acc.p2.max + acc.p3.max;
  return { pillars, total, totalMax, level: levelFor(total, totalMax) };
}

export type TallyCalculated = Partial<Record<'p1' | 'p1_max' | 'p2' | 'p2_max' | 'p3' | 'p3_max' | 'total' | 'total_max', number>>;

/** Vrai si les champs calculés envoyés par Tally diffèrent du recalcul serveur (le serveur fait foi). */
export function hasTallyMismatch(score: Score, calc: TallyCalculated): boolean {
  const expected: TallyCalculated = {
    p1: score.pillars.p1.points, p1_max: score.pillars.p1.max,
    p2: score.pillars.p2.points, p2_max: score.pillars.p2.max,
    p3: score.pillars.p3.points, p3_max: score.pillars.p3.max,
    total: score.total, total_max: score.totalMax,
  };
  return (Object.keys(calc) as (keyof TallyCalculated)[]).some((k) => calc[k] !== undefined && calc[k] !== expected[k]);
}
