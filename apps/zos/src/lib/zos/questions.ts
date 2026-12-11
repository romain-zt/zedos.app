/**
 * Spec Tally « Étude e-commerce » (Pack lancement prospection, §3.1).
 * Libellés exacts de la version retenue : ils servent aussi au mapping du webhook.
 */
export type Pillar = 'p1' | 'p2' | 'p3';

export type ScoredQuestionId =
  | 'q1_page_pub' | 'q2_ab_pub' | 'q3_google' | 'q4_chatgpt'
  | 'q5_commande_tel' | 'q6_frais' | 'q7_avis' | 'q8_paiement'
  | 'q9_outils' | 'q10_sources' | 'q11_roas' | 'q12_abandon';

export type StudyQuestionId = 'q13_profil' | 'q14_priorite' | 'q15_blocage' | 'q16_solution' | 'q17_commentaire';
export type QuestionId = ScoredQuestionId | StudyQuestionId;

/** Réponses normalisées d'une question notée. */
export type ScoredAnswer = 'oui' | 'non' | 'jnsp' | 'pas_de_pub' | 'pas_teste';

export interface ScoredQuestion {
  id: ScoredQuestionId;
  pillar: Pillar;
  label: string;
  /** Réponses qui retirent la question du calcul (le maximum baisse d'autant). */
  excluded: readonly ScoredAnswer[];
}

export const PILLARS: Record<Pillar, string> = {
  p1: 'Pub et visibilité',
  p2: 'La boutique sur téléphone',
  p3: 'Ce que vous mesurez',
};

export const SCORED_QUESTIONS: readonly ScoredQuestion[] = [
  { id: 'q1_page_pub', pillar: 'p1', excluded: ['pas_de_pub'], label: "Vos pubs mènent-elles à une page faite pour elles, plutôt qu'à l'accueil ou au catalogue ?" },
  { id: 'q2_ab_pub', pillar: 'p1', excluded: ['pas_de_pub'], label: 'Ces trois derniers mois, avez-vous comparé deux versions d’une même pub ?' },
  { id: 'q3_google', pillar: 'p1', excluded: [], label: 'Quand on cherche ce que vous vendez sur Google, sans votre nom, vous trouve-t-on en première page ?' },
  { id: 'q4_chatgpt', pillar: 'p1', excluded: ['pas_teste'], label: 'Quand on demande à ChatGPT une boutique comme la vôtre, vous cite-t-il ?' },
  { id: 'q5_commande_tel', pillar: 'p2', excluded: [], label: 'Ce mois-ci, avez-vous passé une commande de bout en bout sur votre téléphone ?' },
  { id: 'q6_frais', pillar: 'p2', excluded: [], label: 'Le prix et les frais de livraison se voient-ils avant le panier ?' },
  { id: 'q7_avis', pillar: 'p2', excluded: [], label: 'Des avis clients figurent-ils sur la fiche produit ?' },
  { id: 'q8_paiement', pillar: 'p2', excluded: [], label: 'Peut-on payer en un geste, avec Apple Pay, Google Pay ou PayPal ?' },
  { id: 'q9_outils', pillar: 'p3', excluded: [], label: 'Vos outils de mesure (pixel Meta, Google Analytics) sont-ils installés et vérifiés ?' },
  { id: 'q10_sources', pillar: 'p3', excluded: [], label: 'Suivez-vous vos ventes par source : pub, Google, réseaux, e-mail ?' },
  { id: 'q11_roas', pillar: 'p3', excluded: ['pas_de_pub'], label: 'Savez-vous combien vous rapporte un euro de pub ?' },
  { id: 'q12_abandon', pillar: 'p3', excluded: [], label: 'Savez-vous où vos visiteurs abandonnent : avant le panier, au panier ou au paiement ?' },
];

export const STUDY_QUESTIONS: readonly { id: StudyQuestionId; label: string }[] = [
  { id: 'q13_profil', label: 'Qui êtes-vous ?' },
  { id: 'q14_priorite', label: 'Votre priorité pour les 3 à 12 prochains mois ?' },
  { id: 'q15_blocage', label: "Qu'est-ce qui vous bloque ?" },
  { id: 'q16_solution', label: 'Quelle serait la solution idéale, selon vous ?' },
  { id: 'q17_commentaire', label: 'Un commentaire ?' },
];

export const CALCULATED_FIELDS = ['p1', 'p1_max', 'p2', 'p2_max', 'p3', 'p3_max', 'total', 'total_max'] as const;
export type CalculatedField = (typeof CALCULATED_FIELDS)[number];

export const HIDDEN_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'variant'] as const;
export type HiddenField = (typeof HIDDEN_FIELDS)[number];

export type ScoredAnswers = Partial<Record<ScoredQuestionId, ScoredAnswer>>;

/** Normalise un libellé de choix Tally (« Oui », « Je ne sais pas »…) en valeur interne. */
export function normalizeChoice(raw: string): ScoredAnswer | null {
  const v = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[’']/g, "'");
  if (v === 'oui') return 'oui';
  if (v === 'non') return 'non';
  if (v === 'je ne sais pas' || v === 'jnsp') return 'jnsp';
  if (v === 'pas de pub') return 'pas_de_pub';
  if (v === 'pas teste') return 'pas_teste';
  return null;
}
