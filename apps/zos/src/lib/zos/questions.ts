/**
 * Spec Tally « Étude e-commerce » v3 (orchestration v3, §3) : 18 questions dont 2 facultatives.
 * 12 questions notées (3 étapes × 4) + 6 questions non notées (étude, aiguillage).
 * Les libellés v3 servent au mapping du webhook ; les libellés v1 restent reconnus (compatibilité).
 */
export type Pillar = 'p1' | 'p2' | 'p3';

export type ScoredQuestionId =
  | 'q1_page_pub' | 'q2_ab_pub' | 'q3_google' | 'q4_chatgpt'
  | 'q5_commande_tel' | 'q6_frais' | 'q7_avis' | 'q8_paiement'
  | 'q9_purchase' | 'q10_sources' | 'q11_seuil' | 'q12_abandon';

export type StudyQuestionId = 'q13_taille' | 'q14_priorite' | 'q15_frein' | 'q16_derniere_fois' | 'q17_url' | 'q18_regarder';
/** IDs v1 encore acceptés à l'entrée (anciens formulaires, anciennes réponses stockées). */
export type LegacyStudyQuestionId = 'q13_profil' | 'q15_blocage' | 'q16_solution' | 'q17_commentaire';
export type QuestionId = ScoredQuestionId | StudyQuestionId;

/**
 * Réponses normalisées d'une question notée.
 * `pas_teste` = « Pas vérifié » / « Pas testé ». q1 et q5 ont des choix factuels propres (v3).
 */
export type ScoredAnswer =
  | 'oui' | 'non' | 'jnsp' | 'pas_de_pub' | 'pas_teste'
  | 'fiche_produit' | 'page_dediee' | 'accueil'
  | 'ce_mois' | 'plus_longtemps' | 'jamais';

export interface ScoredQuestion {
  id: ScoredQuestionId;
  pillar: Pillar;
  label: string;
  /** Réponses acceptées pour cette question (v3 + valeurs v1 tolérées). */
  accepts: readonly ScoredAnswer[];
  /** Réponses qui retirent la question du calcul (le maximum baisse d'autant). */
  excluded: readonly ScoredAnswer[];
  /** Libellés v1, pour relire les anciens formulaires. */
  legacyLabels?: readonly string[];
  legacyIds?: readonly string[];
}

export const PILLARS: Record<Pillar, string> = {
  p1: 'Votre pub et ce qu’elle promet',
  p2: 'Votre boutique sur téléphone',
  p3: 'Ce que vous mesurez',
};

const YN = ['oui', 'non'] as const;

export const SCORED_QUESTIONS: readonly ScoredQuestion[] = [
  {
    id: 'q1_page_pub', pillar: 'p1', label: 'Quand on touche votre pub, on arrive où ?',
    accepts: ['fiche_produit', 'page_dediee', 'accueil', 'pas_de_pub', ...YN, 'jnsp'], excluded: ['pas_de_pub'],
    legacyLabels: ["Vos pubs mènent-elles à une page faite pour elles, plutôt qu'à l'accueil ou au catalogue ?"],
  },
  {
    id: 'q2_ab_pub', pillar: 'p1', label: 'Ces 3 derniers mois, avez-vous fait tourner deux textes différents pour la même pub ?',
    accepts: [...YN, 'pas_de_pub', 'jnsp'], excluded: ['pas_de_pub'],
    legacyLabels: ['Ces trois derniers mois, avez-vous comparé deux versions d’une même pub ?'],
  },
  {
    id: 'q3_google', pillar: 'p1', label: 'Faites le test : en navigation privée, tapez ce que vous vendez, sans votre nom. Votre boutique apparaît-elle sur la première page ?',
    accepts: [...YN, 'pas_teste', 'jnsp'], excluded: ['pas_teste'],
    legacyLabels: ['Quand on cherche ce que vous vendez sur Google, sans votre nom, vous trouve-t-on en première page ?'],
  },
  {
    id: 'q4_chatgpt', pillar: 'p1', label: 'Faites le test : demandez à ChatGPT « Quelle boutique en ligne me conseilles-tu pour [ce que vous vendez] ? ». Vous cite-t-il ?',
    accepts: [...YN, 'pas_teste', 'jnsp'], excluded: ['pas_teste'],
    legacyLabels: ['Quand on demande à ChatGPT une boutique comme la vôtre, vous cite-t-il ?'],
  },
  {
    id: 'q5_commande_tel', pillar: 'p2', label: 'La dernière fois que vous avez commandé sur votre propre boutique, depuis votre téléphone, c’était quand ?',
    accepts: ['ce_mois', 'plus_longtemps', 'jamais', ...YN], excluded: [],
    legacyLabels: ['Ce mois-ci, avez-vous passé une commande de bout en bout sur votre téléphone ?'],
  },
  {
    id: 'q6_frais', pillar: 'p2', label: 'Faites le test : ouvrez votre produit le plus vendu sur votre téléphone. Sans rien toucher, voit-on le coût de la livraison ?',
    // « Pas vérifié » vaut 0 ici (pas hors score) : c'est le test le plus simple du questionnaire.
    accepts: [...YN, 'pas_teste', 'jnsp'], excluded: [],
    legacyLabels: ['Le prix et les frais de livraison se voient-ils avant le panier ?'],
  },
  {
    id: 'q7_avis', pillar: 'p2', label: 'Des avis clients s’affichent-ils sur vos fiches produit ?',
    accepts: [...YN, 'jnsp'], excluded: [],
    legacyLabels: ['Des avis clients figurent-ils sur la fiche produit ?'],
  },
  {
    id: 'q8_paiement', pillar: 'p2', label: 'Sur téléphone, peut-on payer en un geste (Shop Pay, Apple Pay, Google Pay ou PayPal) ?',
    accepts: [...YN, 'jnsp'], excluded: [],
    legacyLabels: ['Peut-on payer en un geste, avec Apple Pay, Google Pay ou PayPal ?'],
  },
  {
    id: 'q9_purchase', pillar: 'p3', label: 'Quand une commande passe, Meta la voit-elle remonter ?',
    accepts: [...YN, 'jnsp', 'pas_de_pub'], excluded: ['pas_de_pub'],
    legacyIds: ['q9_outils'],
    legacyLabels: ['Vos outils de mesure (pixel Meta, Google Analytics) sont-ils installés et vérifiés ?'],
  },
  {
    id: 'q10_sources', pillar: 'p3', label: 'Dans Shopify, voyez-vous vos ventes par source : pub, Google, e-mail ?',
    accepts: [...YN, 'jnsp'], excluded: [],
    legacyLabels: ['Suivez-vous vos ventes par source : pub, Google, réseaux, e-mail ?'],
  },
  {
    id: 'q11_seuil', pillar: 'p3', label: 'Connaissez-vous votre seuil : combien de ventes 1 € de pub doit rapporter pour ne rien perdre ?',
    accepts: [...YN, 'jnsp', 'pas_de_pub'], excluded: ['pas_de_pub'],
    legacyIds: ['q11_roas'],
    legacyLabels: ['Savez-vous combien vous rapporte un euro de pub ?'],
  },
  {
    id: 'q12_abandon', pillar: 'p3', label: 'Savez-vous à quelle étape partent le plus de visiteurs : fiche produit, panier ou paiement ?',
    accepts: [...YN, 'jnsp'], excluded: [],
    legacyLabels: ['Savez-vous où vos visiteurs abandonnent : avant le panier, au panier ou au paiement ?'],
  },
];

export const SCORED_BY_ID: ReadonlyMap<ScoredQuestionId, ScoredQuestion> = new Map(SCORED_QUESTIONS.map((q) => [q.id, q]));

/** Réponses qui valent 1 point. */
export const POSITIVE_ANSWERS: readonly ScoredAnswer[] = ['oui', 'fiche_produit', 'page_dediee', 'ce_mois'];

/** 1 point, 0 point, ou `null` = hors score (le maximum baisse). Réponse absente = 0, comme « Non ». */
export function pointsFor(q: ScoredQuestion, a: ScoredAnswer | undefined): 0 | 1 | null {
  if (a && q.excluded.includes(a)) return null;
  return a && POSITIVE_ANSWERS.includes(a) ? 1 : 0;
}

export interface StudyQuestion {
  id: StudyQuestionId;
  label: string;
  optional: boolean;
  legacyLabels?: readonly string[];
}

export const STUDY_QUESTIONS: readonly StudyQuestion[] = [
  { id: 'q13_taille', label: 'Votre boutique, aujourd’hui ?', optional: false },
  { id: 'q14_priorite', label: 'Pour les 6 prochains mois, la priorité ?', optional: false, legacyLabels: ['Votre priorité pour les 3 à 12 prochains mois ?'] },
  { id: 'q15_frein', label: 'Le plus gros frein, en ce moment ?', optional: false },
  { id: 'q16_derniere_fois', label: 'La dernière fois que vous avez amélioré votre boutique, comment avez-vous fait ?', optional: false },
  { id: 'q17_url', label: 'L’adresse de votre boutique', optional: true },
  { id: 'q18_regarder', label: 'Une chose que vous aimeriez qu’on regarde en premier ?', optional: true },
];

export const LEGACY_STUDY_QUESTIONS: readonly { id: LegacyStudyQuestionId; label: string }[] = [
  { id: 'q13_profil', label: 'Qui êtes-vous ?' },
  { id: 'q15_blocage', label: "Qu'est-ce qui vous bloque ?" },
  { id: 'q16_solution', label: 'Quelle serait la solution idéale, selon vous ?' },
  { id: 'q17_commentaire', label: 'Un commentaire ?' },
];

/** Champs libres qui peuvent identifier la boutique : effacés à l'anonymisation (suppression de compte). */
export const IDENTIFYING_STUDY_KEYS = ['q17_url', 'q18_regarder', 'q15_frein_autre', 'q17_commentaire'] as const;

export const CALCULATED_FIELDS = ['p1', 'p1_max', 'p2', 'p2_max', 'p3', 'p3_max', 'total', 'total_max'] as const;
export type CalculatedField = (typeof CALCULATED_FIELDS)[number];

export const HIDDEN_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'variant'] as const;
export type HiddenField = (typeof HIDDEN_FIELDS)[number];

export type ScoredAnswers = Partial<Record<ScoredQuestionId, ScoredAnswer>>;

const simplify = (raw: string) =>
  raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').replace(/[.!?…]+$/, '');

/** Normalise un libellé de choix Tally (« Oui », « Pas vérifié », « Sur l'accueil ou une collection »…) en valeur interne. */
export function normalizeChoice(raw: string): ScoredAnswer | null {
  const v = simplify(raw);
  if (v === 'oui') return 'oui';
  if (v === 'non') return 'non';
  if (v === 'je ne sais pas' || v === 'jnsp') return 'jnsp';
  if (v === 'pas de pub' || v.startsWith("je n'ai pas de pub")) return 'pas_de_pub';
  if (v === 'pas teste' || v === 'pas verifie') return 'pas_teste';
  if (v.startsWith('sur la fiche du produit')) return 'fiche_produit';
  if (v.startsWith('sur une page faite pour')) return 'page_dediee';
  if (v.startsWith("sur l'accueil") || v.includes('une collection')) return 'accueil';
  if (v === 'ce mois-ci' || v === 'ce mois ci') return 'ce_mois';
  if (v.startsWith('il y a plus longtemps')) return 'plus_longtemps';
  if (v === 'jamais') return 'jamais';
  return null;
}

/** Réponse acceptée pour cette question ? (une réponse hors liste est ignorée, jamais devinée). */
export function acceptsAnswer(id: ScoredQuestionId, a: ScoredAnswer): boolean {
  return SCORED_BY_ID.get(id)?.accepts.includes(a) ?? false;
}

const LEGACY_ID_MAP: ReadonlyMap<string, ScoredQuestionId> = new Map(
  SCORED_QUESTIONS.flatMap((q) => (q.legacyIds ?? []).map((l) => [l, q.id] as const)),
);

/** Relit des réponses stockées (v1 ou v3) avec les IDs v3. Les valeurs inconnues sont ignorées. */
export function upgradeAnswers(stored: Record<string, unknown> | null | undefined): ScoredAnswers {
  const out: ScoredAnswers = {};
  for (const [k, v] of Object.entries(stored ?? {})) {
    const id = (LEGACY_ID_MAP.get(k) ?? k) as ScoredQuestionId;
    if (!SCORED_BY_ID.has(id) || typeof v !== 'string') continue;
    if (acceptsAnswer(id, v as ScoredAnswer) && out[id] === undefined) out[id] = v as ScoredAnswer;
    else if (acceptsAnswer(id, v as ScoredAnswer) && !LEGACY_ID_MAP.has(k)) out[id] = v as ScoredAnswer;
  }
  return out;
}
