import type { ScoredAnswer, ScoredAnswers, ScoredQuestionId } from './questions';

export interface Constat {
  questionId: ScoredQuestionId;
  answer: ScoredAnswer;
  /** Constat vérifiable, écrit à partir de la réponse. */
  text: string;
  /** Test à faire sur la boutique. */
  test: string;
  testDuration: '30 s' | '30 min';
}

/** Ordre de priorité (Pack §3.3) : du plus proche de la commande au plus loin. */
export const PRIORITY_ORDER: readonly ScoredQuestionId[] = [
  'q6_frais', 'q8_paiement', 'q5_commande_tel', 'q7_avis', 'q1_page_pub', 'q12_abandon',
  'q9_outils', 'q11_roas', 'q10_sources', 'q2_ab_pub', 'q3_google', 'q4_chatgpt',
];

export const NOTHING_TO_FIX = 'Rien à corriger en priorité sur ces points. On vous le dit.';

const answerWord = (a: ScoredAnswer) => (a === 'jnsp' ? '« Je ne sais pas »' : '« Non »');

function template(q: ScoredQuestionId, a: ScoredAnswer): Omit<Constat, 'questionId' | 'answer'> | null {
  switch (q) {
    case 'q6_frais':
      return a === 'jnsp'
        ? { text: 'Vous ne savez pas si vos frais de livraison se voient avant le panier.', test: 'Ouvrez votre fiche produit la plus vendue sur votre téléphone, et cherchez le mot « livraison ».', testDuration: '30 s' }
        : { text: 'Vous avez répondu que le prix et les frais de livraison ne se voient pas avant le panier. Chez Baymard, « frais en plus trop élevés » est la première raison d’abandon citée (40 % des acheteurs américains qui ont abandonné, hors simple lèche-vitrine).', test: 'Ouvrez une fiche produit sur votre téléphone. Le coût de livraison se lit-il sans cliquer ?', testDuration: '30 min' };
    case 'q8_paiement':
      return { text: `Vous avez répondu ${answerWord(a)} au paiement en un geste (Apple Pay, Google Pay, PayPal). Sur téléphone, chaque champ à remplir est une occasion de partir.`, test: 'Dans Shopify, Réglages → Paiements : vérifiez ce qui est activé, puis payez une commande test sur votre téléphone.', testDuration: '30 min' };
    case 'q5_commande_tel':
      return { text: 'Vous n’avez pas passé de commande complète sur votre téléphone ce mois-ci. C’est le test le plus simple, et celui qui montre le plus de choses.', test: 'Commandez votre produit le plus vendu sur votre téléphone, chronomètre en marche, et notez chaque hésitation.', testDuration: '30 min' };
    case 'q7_avis':
      return { text: 'Vous avez répondu qu’il n’y a pas d’avis clients sur la fiche produit. Un nouveau visiteur ne vous connaît pas : les avis sont souvent la seule voix qui n’est pas la vôtre.', test: 'Écrivez à vos 10 derniers clients avec une seule question (modèle dans la fiche 2).', testDuration: '30 min' };
    case 'q1_page_pub':
      return { text: 'Vous avez répondu que vos pubs mènent à l’accueil ou au catalogue. Le visiteur arrive pour un produit et tombe sur tous les autres.', test: 'Ouvrez votre pub active, cliquez, et comptez les clics jusqu’au bouton « Ajouter au panier ».', testDuration: '30 min' };
    case 'q12_abandon':
      return { text: 'Vous ne savez pas où vos visiteurs abandonnent. Sans cette réponse, on corrige au hasard.', test: 'Shopify, Analyses → rapport « Comportement » / entonnoir de conversion : notez les 4 chiffres (sessions, ajout au panier, paiement commencé, commande).', testDuration: '30 min' };
    case 'q9_outils':
      return { text: 'Vos outils de mesure ne sont pas vérifiés.', test: 'Extension Meta Pixel Helper sur votre boutique, puis une commande test : l’événement « Purchase » remonte-t-il ?', testDuration: '30 min' };
    case 'q11_roas':
      return { text: 'Vous avez répondu ne pas savoir ce que rapporte un euro de pub.', test: 'Le calcul de la fiche 3 (seuil de rentabilité = 1 ÷ taux de marge), avec vos chiffres.', testDuration: '30 min' };
    case 'q10_sources':
      return { text: 'Vous ne suivez pas vos ventes par source.', test: 'Ajoutez des UTM à vos liens de pub, d’e-mail et de réseaux (modèle dans la fiche 3).', testDuration: '30 min' };
    case 'q2_ab_pub':
      return { text: 'Vous n’avez pas comparé deux versions d’une pub ces trois derniers mois. Le texte de la pub est la seule chose qu’on peut tester proprement avec un petit budget.', test: 'Réécrivez seulement les 125 premiers caractères de votre pub active, et lancez les deux versions.', testDuration: '30 min' };
    case 'q3_google':
      return { text: a === 'jnsp' ? 'Vous ne savez pas si vous êtes en première page de Google sans votre nom.' : 'Vous n’êtes pas en première page de Google sans votre nom.', test: 'Navigation privée, tapez ce que vous vendez + votre ville ou votre spécialité.', testDuration: '30 s' };
    case 'q4_chatgpt':
      return { text: a === 'pas_teste' ? 'Vous n’avez pas encore testé si ChatGPT vous cite. Ça prend 30 secondes.' : 'ChatGPT ne vous cite pas quand on lui demande une boutique comme la vôtre.', test: 'Demandez à ChatGPT « Quelle boutique en ligne me conseilles-tu pour [ce que vous vendez] ? ».', testDuration: '30 s' };
  }
}

const isGap = (a: ScoredAnswer | undefined) => a === 'non' || a === 'jnsp';

/**
 * Les 3 premiers « Non / Je ne sais pas » dans l'ordre de priorité ;
 * s'il y en a moins de 3, on complète avec « Pas testé ». Liste vide => NOTHING_TO_FIX.
 */
export function pickConstats(answers: ScoredAnswers, limit = 3): Constat[] {
  const picked: Constat[] = [];
  const push = (q: ScoredQuestionId, a: ScoredAnswer) => {
    const t = template(q, a);
    if (t && picked.length < limit) picked.push({ questionId: q, answer: a, ...t });
  };
  for (const q of PRIORITY_ORDER) {
    const a = answers[q];
    if (a && isGap(a)) push(q, a);
  }
  for (const q of PRIORITY_ORDER) {
    if (answers[q] === 'pas_teste') push(q, 'pas_teste');
  }
  return picked;
}
