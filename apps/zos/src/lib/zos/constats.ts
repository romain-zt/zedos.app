import type { Profile } from './profile';
import type { ScoredAnswer, ScoredAnswers, ScoredQuestionId } from './questions';

/** Fiche terrain liée (lead magnets v3) : 1 pub & promesse · 2 panier · 3 mesure · 4 « en règle ». */
export type FicheNumber = 1 | 2 | 3;

export interface Constat {
  /** ID stable : `x_…` pour une règle croisée, sinon l'ID de la question. */
  id: string;
  kind: 'croise' | 'simple';
  /** Question principale (compatibilité v1). */
  questionId: ScoredQuestionId;
  /** Toutes les questions que ce constat couvre (une question couverte ne reparaît pas en constat simple). */
  questionIds: readonly ScoredQuestionId[];
  answer: ScoredAnswer;
  text: string;
  test: string;
  testDuration: '30 s' | '30 min';
  fiche: FicheNumber | null;
}

export interface Orientation {
  constats: Constat[];
  /** Ligne « Votre porte », seulement si la réponse q16 (ou q13) la justifie. */
  porte: string | null;
  /** Défaut avoué quand la priorité déclarée n'est pas couverte (réachat). */
  priorityNote: string | null;
}

/** Ordre simple validé (orchestration v3 §2.3, point 2). */
export const PRIORITY_ORDER: readonly ScoredQuestionId[] = [
  'q6_frais', 'q8_paiement', 'q5_commande_tel', 'q7_avis', 'q1_page_pub', 'q12_abandon',
  'q9_purchase', 'q11_seuil', 'q10_sources', 'q2_ab_pub', 'q3_google', 'q4_chatgpt',
];

/** Priorité « Plus de visiteurs » : les questions de la pub et de la visibilité passent devant (après les règles croisées). */
const VISITOR_FIRST: readonly ScoredQuestionId[] = ['q1_page_pub', 'q2_ab_pub', 'q3_google', 'q4_chatgpt'];

export const NOTHING_TO_FIX = 'Rien à corriger en priorité sur ces points. On vous le dit.';
export const REACHAT_NOTE = 'Ce questionnaire ne couvre pas encore le réachat. Votre priorité est notée : elle compte pour la suite de l’étude.';
export const SMALL_SHOP_NOTE = 'Avec moins de 100 commandes par mois, un test A/B demande trop de visites pour conclure : comparez plutôt les étapes avant/après (ajouts au panier, paiements commencés).';

export const PORTES = {
  aucune: 'Votre sujet, c’est d’abord de faire venir. Le chapitre 1 du guide (la pub et sa page) est le bon point de départ.',
  seul: 'Le guide et les fiches sont faits pour vous : chaque geste se fait sans développeur.',
  appli: 'Le générateur d’accroche du tableau de bord fait le geste n° 2 du guide.',
  paye: 'Si un jour vous préférez qu’on le fasse, répondez au mail du rapport.',
} as const;

const GAPS: readonly ScoredAnswer[] = ['non', 'jnsp', 'accueil', 'plus_longtemps', 'jamais'];
const isGap = (q: ScoredQuestionId, a: ScoredAnswer | undefined) => !!a && (GAPS.includes(a) || (q === 'q6_frais' && a === 'pas_teste'));
const isNo = (a: ScoredAnswer | undefined) => a === 'non' || a === 'jnsp';
const small = (p: Profile) => p.taille === 'aucune' || p.taille === 'moins_100';

function abTest(p: Profile, base: string) {
  return small(p)
    ? `${base}, publiez la nouvelle version, puis comparez les étapes avant/après (ajouts au panier, paiements commencés).`
    : `${base}, et faites tourner les deux versions avec le même budget.`;
}

interface CrossRule {
  id: string;
  questionIds: readonly ScoredQuestionId[];
  when: (a: ScoredAnswers) => boolean;
  build: (a: ScoredAnswers, p: Profile) => Pick<Constat, 'text' | 'test' | 'testDuration' | 'fiche'>;
}

/** Les 5 règles croisées (orchestration v3 §2.3) : elles combinent deux réponses, donc ne peuvent pas être génériques. */
export const CROSS_RULES: readonly CrossRule[] = [
  {
    id: 'x_accueil_sans_seuil',
    questionIds: ['q1_page_pub', 'q11_seuil'],
    when: (a) => (a.q1_page_pub === 'accueil' || a.q1_page_pub === 'non') && a.q11_seuil === 'non',
    build: () => ({
      text: 'Vous payez pour amener des visiteurs sur l’accueil, et vous ne savez pas encore ce que 1 € de pub doit rapporter. Avant de toucher à la pub, calculez votre seuil : c’est lui qui dira si le reste vaut l’effort.',
      test: 'Faites le calcul du bloc « Votre seuil » ci-dessous avec vos chiffres : 1 ÷ votre marge. La fiche 3 le reprend pas à pas.',
      testDuration: '30 s', fiche: 3,
    }),
  },
  {
    id: 'x_frais_et_paiement',
    questionIds: ['q6_frais', 'q8_paiement'],
    when: (a) => a.q6_frais === 'non' && isNo(a.q8_paiement),
    build: () => ({
      text: 'Sur téléphone, votre client découvre les frais au panier, puis doit taper sa carte. Ce sont deux des raisons d’abandon les plus citées (Baymard : 40 % frais en plus, 9 % moyens de paiement).',
      test: 'Faites la commande témoin : votre pub, votre téléphone, chronomètre en marche, jusqu’au paiement. Notez où les frais apparaissent et combien de champs il faut taper.',
      testDuration: '30 min', fiche: 2,
    }),
  },
  {
    id: 'x_mesure_aveugle',
    questionIds: ['q9_purchase', 'q10_sources'],
    when: (a) => isNo(a.q9_purchase) && isNo(a.q10_sources),
    build: () => ({
      text: 'Ni Meta ni Shopify ne vous disent d’où vient une vente. Toute autre correction se jugera à l’aveugle : on commence par là.',
      test: 'Passez une commande test et vérifiez que l’événement « Purchase » remonte dans le Gestionnaire d’événements Meta, puis étiquetez vos liens de pub (UTM, modèle dans la fiche 3).',
      testDuration: '30 min', fiche: 3,
    }),
  },
  {
    id: 'x_page_tient_promesse',
    questionIds: ['q2_ab_pub'],
    when: (a) => a.q2_ab_pub === 'non' && (a.q1_page_pub === 'fiche_produit' || a.q1_page_pub === 'page_dediee' || a.q1_page_pub === 'oui'),
    build: (_a, p) => ({
      text: 'Votre page tient déjà la promesse de la pub. Le prochain gain se cherche dans les 125 premiers caractères du texte de la pub.',
      test: abTest(p, 'Réécrivez seulement les 125 premiers caractères avec le générateur d’accroches ci-dessous'),
      testDuration: '30 min', fiche: 1,
    }),
  },
  {
    id: 'x_jamais_commande',
    questionIds: ['q5_commande_tel'],
    when: (a) => a.q5_commande_tel === 'jamais',
    build: () => ({
      text: 'Vous n’avez jamais commandé sur votre téléphone depuis votre propre pub. C’est le test qui montre le plus de choses en 10 minutes.',
      test: 'Commande témoin : touchez votre pub sur votre téléphone, commandez votre produit le plus vendu, chronomètre en marche, et notez chaque hésitation.',
      testDuration: '30 min', fiche: 2,
    }),
  },
];

function simple(q: ScoredQuestionId, a: ScoredAnswer, p: Profile): Pick<Constat, 'text' | 'test' | 'testDuration' | 'fiche'> | null {
  switch (q) {
    case 'q6_frais':
      return a === 'non'
        ? { text: 'Sur le premier écran de votre produit le plus vendu, le coût de la livraison ne se voit pas. Chez Baymard, « frais en plus trop élevés » est la première raison d’abandon citée (40 % des acheteurs américains qui ont abandonné, hors simple lèche-vitrine).', test: 'Ajoutez une ligne « Livraison : … » sous le prix, puis rouvrez la fiche sur votre téléphone sans faire défiler.', testDuration: '30 min', fiche: 2 }
        : { text: 'Vous n’avez pas encore vérifié si le coût de la livraison se voit sur le premier écran de votre produit le plus vendu.', test: 'Ouvrez votre produit le plus vendu sur votre téléphone et cherchez le mot « livraison » sans faire défiler.', testDuration: '30 s', fiche: 2 };
    case 'q8_paiement':
      return { text: a === 'jnsp' ? 'Vous ne savez pas si l’on peut payer en un geste sur votre boutique. Sur téléphone, chaque champ à remplir est une occasion de partir.' : 'Sur téléphone, on ne peut pas payer en un geste chez vous. Chaque champ à remplir est une occasion de partir.', test: 'Shopify, Paramètres → Paiements : vérifiez Shop Pay, Apple Pay, Google Pay, PayPal, puis payez une commande test sur votre téléphone.', testDuration: '30 min', fiche: 2 };
    case 'q5_commande_tel':
      return { text: 'Votre dernière commande sur votre propre boutique, depuis votre téléphone, date de plus d’un mois. C’est le test le plus simple, et celui qui montre le plus de choses.', test: 'Commandez votre produit le plus vendu sur votre téléphone, chronomètre en marche, et notez chaque hésitation.', testDuration: '30 min', fiche: 2 };
    case 'q7_avis':
      return { text: a === 'jnsp' ? 'Vous ne savez pas si des avis s’affichent sur vos fiches produit.' : 'Aucun avis client ne s’affiche sur vos fiches produit. Un nouveau visiteur ne vous connaît pas : les avis sont souvent la seule voix qui n’est pas la vôtre.', test: 'Écrivez à vos 10 derniers clients avec une seule question (modèle dans la fiche 2).', testDuration: '30 min', fiche: 2 };
    case 'q1_page_pub':
      return { text: 'Votre pub mène à l’accueil ou à une collection. Le visiteur arrive pour un produit et tombe sur tous les autres.', test: 'Touchez votre pub sur votre téléphone et comptez les gestes jusqu’au bouton « Ajouter au panier ».', testDuration: '30 s', fiche: 1 };
    case 'q12_abandon':
      return { text: 'Vous ne savez pas à quelle étape partent le plus de visiteurs. Sans cette réponse, on corrige au hasard.', test: 'Shopify, Analyses → entonnoir de conversion : notez les 4 chiffres (sessions, ajouts au panier, paiements commencés, commandes).', testDuration: '30 min', fiche: 3 };
    case 'q9_purchase':
      return { text: 'Vous ne savez pas si Meta voit remonter vos commandes. Sans l’événement « Purchase », la pub optimise à l’aveugle.', test: 'Passez une commande test, puis ouvrez le Gestionnaire d’événements Meta : l’événement « Purchase » apparaît-il ?', testDuration: '30 min', fiche: 3 };
    case 'q11_seuil':
      return { text: 'Vous ne connaissez pas encore votre seuil : ce que 1 € de pub doit rapporter pour ne rien perdre.', test: 'Faites le calcul du bloc « Votre seuil » ci-dessous : 1 ÷ votre marge.', testDuration: '30 s', fiche: 3 };
    case 'q10_sources':
      return { text: 'Dans Shopify, vous ne voyez pas vos ventes par source.', test: 'Ajoutez des UTM à vos liens de pub, d’e-mail et de réseaux (modèle dans la fiche 3).', testDuration: '30 min', fiche: 3 };
    case 'q2_ab_pub':
      return { text: 'Vous n’avez pas fait tourner deux textes pour la même pub ces 3 derniers mois. Le texte est ce qu’on teste le plus simplement avec un petit budget.', test: abTest(p, 'Réécrivez seulement les 125 premiers caractères de votre pub active'), testDuration: '30 min', fiche: 1 };
    case 'q3_google':
      return { text: a === 'pas_teste' ? 'Vous n’avez pas encore fait le test Google sans votre nom. Ça prend 30 secondes.' : a === 'jnsp' ? 'Vous ne savez pas si vous êtes en première page de Google sans votre nom.' : 'Sans votre nom, votre boutique n’apparaît pas en première page de Google.', test: 'Navigation privée, tapez ce que vous vendez + votre ville ou votre spécialité.', testDuration: '30 s', fiche: null };
    case 'q4_chatgpt':
      return { text: a === 'pas_teste' ? 'Vous n’avez pas encore testé si ChatGPT vous cite. Ça prend 30 secondes.' : 'ChatGPT ne vous cite pas quand on lui demande une boutique comme la vôtre.', test: 'Demandez à ChatGPT « Quelle boutique en ligne me conseilles-tu pour [ce que vous vendez] ? » et notez qui il cite à votre place.', testDuration: '30 s', fiche: null };
  }
}

const EMPTY_PROFILE: Profile = { taille: null, priorite: null, derniereFois: null, url: null };

/** La ligne « Votre porte » : une seule, sobre, et seulement si la réponse la justifie. */
export function pickPorte(p: Profile): string | null {
  if (p.taille === 'aucune') return PORTES.aucune;
  if (p.derniereFois === 'seul') return PORTES.seul;
  if (p.derniereFois === 'appli') return PORTES.appli;
  if (p.derniereFois === 'paye') return PORTES.paye;
  return null;
}

/**
 * Les 3 points « Par où commencer » (orchestration v3 §2.3) :
 * 1. règles croisées d'abord ; 2. puis l'ordre simple (sans répéter une question déjà couverte) ;
 * 3. tests adaptés à la taille (q13) ; 4. ordre et défaut avoué selon la priorité (q14) ; 5. la porte (q16).
 */
export function orient(answers: ScoredAnswers, profile: Profile = EMPTY_PROFILE, limit = 3): Orientation {
  const picked: Constat[] = [];
  const covered = new Set<ScoredQuestionId>();
  for (const r of CROSS_RULES) {
    if (picked.length >= limit) break;
    if (!r.when(answers) || r.questionIds.some((q) => covered.has(q))) continue;
    r.questionIds.forEach((q) => covered.add(q));
    const qid = r.questionIds[0]!;
    picked.push({ id: r.id, kind: 'croise', questionId: qid, questionIds: r.questionIds, answer: answers[qid]!, ...r.build(answers, profile) });
  }
  const order = profile.priorite === 'visiteurs' ? [...VISITOR_FIRST, ...PRIORITY_ORDER.filter((q) => !VISITOR_FIRST.includes(q))] : PRIORITY_ORDER;
  const pushSimple = (q: ScoredQuestionId, a: ScoredAnswer) => {
    if (picked.length >= limit || covered.has(q)) return;
    const t = simple(q, a, profile);
    if (!t) return;
    covered.add(q);
    picked.push({ id: q, kind: 'simple', questionId: q, questionIds: [q], answer: a, ...t });
  };
  for (const q of order) if (isGap(q, answers[q])) pushSimple(q, answers[q]!);
  for (const q of order) if (answers[q] === 'pas_teste') pushSimple(q, 'pas_teste');
  return { constats: picked, porte: pickPorte(profile), priorityNote: profile.priorite === 'reachat' ? REACHAT_NOTE : null };
}

/** Compatibilité v1 : seulement la liste des constats. */
export function pickConstats(answers: ScoredAnswers, limit = 3, profile: Profile = EMPTY_PROFILE): Constat[] {
  return orient(answers, profile, limit).constats;
}
