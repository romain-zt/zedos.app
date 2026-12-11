import { describe, expect, it } from 'vitest';
import { pickConstats, NOTHING_TO_FIX } from '@/lib/zos/constats';
import { computeScore, hasTallyMismatch, levelFor } from '@/lib/zos/scoring';
import { parseTallySubmission } from '@/lib/zos/tally';
import { ALL, tallyPayload } from './helpers';

const parse = (p: unknown) => {
  const r = parseTallySubmission(p);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('Contrat scoring — 4 cas de test (Pack §3.2 + v3)', () => {
  it('tout « Oui » → 12/12', () => {
    const s = computeScore(parse(tallyPayload(ALL('Oui'))).scored);
    expect([s.total, s.totalMax]).toEqual([12, 12]);
    expect(s.level).toBe('solide');
  });

  it('tout « Non » → 0/12', () => {
    const s = computeScore(parse(tallyPayload(ALL('Non'))).scored);
    expect([s.total, s.totalMax]).toEqual([0, 12]);
    expect(s.pillars.p1.level).toBe('renforcer');
  });

  it('« Pas de pub » ×3 + « Pas testé » → maximum 8, pilier 1 sur 1', () => {
    const answers = { ...ALL('Oui'), q1: 'Je n’ai pas de pub en cours', q2: 'Pas de pub', q11: 'Pas de pub', q4: 'Pas testé' };
    const s = computeScore(parse(tallyPayload(answers)).scored);
    expect(s.totalMax).toBe(8);
    expect(s.pillars.p1.max).toBe(1);
    expect(s.pillars.p1.points).toBe(1);
    expect(s.pillars.p3.max).toBe(3);
  });

  it('v3 : q1 « Sur la fiche du produit de la pub » vaut 1, « Sur l’accueil ou une collection » vaut 0', () => {
    const fiche = parse(tallyPayload({ ...ALL('Non'), q1: 'Sur la fiche du produit de la pub' }));
    expect(fiche.scored.q1_page_pub).toBe('fiche_produit');
    expect(computeScore(fiche.scored).pillars.p1.points).toBe(1);
    const dediee = parse(tallyPayload({ ...ALL('Non'), q1: 'Sur une page faite pour cette pub' }));
    expect(computeScore(dediee.scored).pillars.p1.points).toBe(1);
    const accueil = parse(tallyPayload({ ...ALL('Oui'), q1: 'Sur l’accueil ou une collection' }));
    expect(accueil.scored.q1_page_pub).toBe('accueil');
    expect(computeScore(accueil.scored).pillars.p1).toMatchObject({ points: 3, max: 4 });
  });

  it('v3 : « Pas vérifié » hors score pour Google et ChatGPT, mais 0 pour les frais ; q9 « Pas de pub » hors score', () => {
    const s = computeScore(parse(tallyPayload({ ...ALL('Oui'), q3: 'Pas vérifié', q4: 'Pas vérifié', q6: 'Pas vérifié', q9: 'Pas de pub' })).scored);
    expect(s.pillars.p1).toMatchObject({ points: 2, max: 2 });
    expect(s.pillars.p2).toMatchObject({ points: 3, max: 4 });
    expect(s.pillars.p3).toMatchObject({ points: 3, max: 3 });
  });

  it('v3 : q5 « Ce mois-ci » = 1, « Il y a plus longtemps » et « Jamais » = 0', () => {
    for (const [choice, pts] of [['Ce mois-ci', 1], ['Il y a plus longtemps', 0], ['Jamais', 0]] as const) {
      const v = parse(tallyPayload({ ...ALL('Non'), q5: choice }));
      expect(computeScore(v.scored).pillars.p2.points).toBe(pts);
    }
  });

  it('seuils traduits en points (tableau §3.2)', () => {
    expect([0, 1, 2, 3, 4].map((p) => levelFor(p, 4))).toEqual(['renforcer', 'renforcer', 'en_route', 'solide', 'solide']);
    expect([0, 1, 2, 3].map((p) => levelFor(p, 3))).toEqual(['renforcer', 'renforcer', 'en_route', 'solide']);
    expect([0, 1, 2].map((p) => levelFor(p, 2))).toEqual(['renforcer', 'en_route', 'solide']);
    expect([0, 1].map((p) => levelFor(p, 1))).toEqual(['renforcer', 'solide']);
  });

  it('détecte un écart avec les champs calculés Tally (le serveur fait foi)', () => {
    const s = computeScore(parse(tallyPayload(ALL('Oui'))).scored);
    expect(hasTallyMismatch(s, { total: 12, total_max: 12 })).toBe(false);
    expect(hasTallyMismatch(s, { total: 11 })).toBe(true);
  });
});

describe('Parser Tally v3', () => {
  it('mappe questions, UTM, champs calculés, e-mail normalisé, opt-in non coché par défaut, q18', () => {
    const v = parse(tallyPayload({ q6: 'Je ne sais pas' }, { calc: { p2: 0 } }));
    expect(v.scored.q6_frais).toBe('jnsp');
    expect(v.hidden.utm_source).toBe('cold');
    expect(v.calculated.p2).toBe(0);
    expect(v.email).toBe('camille@maboutique.fr');
    expect(v.marketingOptIn).toBe(false);
    expect(v.study.q18_regarder).toBe('Super étude');
  });

  it('6 questions non notées : taille, priorité, frein unique (+ Autre), dernière fois, URL facultative validée', () => {
    const v = parse(tallyPayload(ALL('Oui'), {
      study: { q13: 'Moins de 100 commandes par mois', q14: 'Que plus de visiteurs achètent', q15: 'Le temps', q16: 'Seul, avec des tutos', q17: 'www.MaBoutique.fr/collections/plaids', q18: 'La page panier' },
    }));
    expect(v.study).toMatchObject({ q13_taille: 'Moins de 100 commandes par mois', q16_derniere_fois: 'Seul, avec des tutos', q17_url: 'https://www.maboutique.fr', q18_regarder: 'La page panier', q15_frein: 'Le temps' });
    const bad = parse(tallyPayload(ALL('Oui'), { study: { q17: 'pas une url du tout' } }));
    expect(bad.study.q17_url).toBeUndefined();
  });

  it('compatibilité v1 : anciens libellés (pixel + GA, ROAS) relus sous les IDs v3', () => {
    const v1Labels: Record<string, string> = {
      q9: 'Vos outils de mesure (pixel Meta, Google Analytics) sont-ils installés et vérifiés ?',
      q11: 'Savez-vous combien vous rapporte un euro de pub ?',
      q1: "Vos pubs mènent-elles à une page faite pour elles, plutôt qu'à l'accueil ou au catalogue ?",
    };
    const v = parse(tallyPayload({ q9: 'Non', q11: 'Oui', q1: 'Non' }, { labels: v1Labels }));
    expect(v.scored).toMatchObject({ q9_purchase: 'non', q11_seuil: 'oui', q1_page_pub: 'non' });
  });

  it('ignore une réponse hors liste pour la question (jamais devinée)', () => {
    const v = parse(tallyPayload({ q7: 'Jamais' }));
    expect(v.scored.q7_avis).toBeUndefined();
  });

  it('rejette un payload invalide', () => {
    expect(parseTallySubmission({ eventType: 'OTHER' }).ok).toBe(false);
  });
});

describe('Ordre simple (sans règle croisée)', () => {
  it('suit l’ordre de priorité q6 → q8 → q5 → q7 …', () => {
    const c = pickConstats({ q3_google: 'non', q8_paiement: 'jnsp', q7_avis: 'non', q5_commande_tel: 'ce_mois', q6_frais: 'oui', q12_abandon: 'non' });
    expect(c.map((x) => x.id)).toEqual(['q8_paiement', 'q7_avis', 'q12_abandon']);
    expect(c.every((x) => x.kind === 'simple')).toBe(true);
    expect(c[0]?.text).toContain('Vous ne savez pas');
  });

  it('complète avec « Pas vérifié », puis rien à corriger', () => {
    const all = Object.fromEntries(['q2_ab_pub', 'q3_google', 'q6_frais', 'q7_avis', 'q8_paiement', 'q9_purchase', 'q10_sources', 'q11_seuil', 'q12_abandon'].map((k) => [k, 'oui']));
    const c = pickConstats({ ...all, q1_page_pub: 'fiche_produit', q5_commande_tel: 'ce_mois', q4_chatgpt: 'pas_teste' });
    expect(c.map((x) => x.id)).toEqual(['q4_chatgpt']);
    expect(pickConstats({})).toEqual([]);
    expect(NOTHING_TO_FIX).toMatch(/On vous le dit/);
  });
});
