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

describe('Contrat scoring — 3 cas de test obligatoires du Pack (§3.2)', () => {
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
    const answers = { ...ALL('Oui'), q1: 'Pas de pub', q2: 'Pas de pub', q11: 'Pas de pub', q4: 'Pas testé' } as const;
    const s = computeScore(parse(tallyPayload(answers)).scored);
    expect(s.totalMax).toBe(8);
    expect(s.pillars.p1.max).toBe(1);
    expect(s.pillars.p1.points).toBe(1);
    expect(s.pillars.p3.max).toBe(3);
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

describe('Parser Tally', () => {
  it('mappe questions, UTM, champs calculés, e-mail normalisé, opt-in non coché par défaut', () => {
    const v = parse(tallyPayload({ q6: 'Je ne sais pas' }, { calc: { p2: 0 } }));
    expect(v.scored.q6_frais).toBe('jnsp');
    expect(v.hidden.utm_source).toBe('cold');
    expect(v.calculated.p2).toBe(0);
    expect(v.email).toBe('camille@maboutique.fr');
    expect(v.marketingOptIn).toBe(false);
    expect(v.study.q17_commentaire).toBe('Super étude');
  });

  it('rejette un payload invalide', () => {
    expect(parseTallySubmission({ eventType: 'OTHER' }).ok).toBe(false);
  });
});

describe('3 constats vérifiables', () => {
  it('suit l’ordre de priorité q6 → q8 → q5 …', () => {
    const c = pickConstats({ q3_google: 'non', q8_paiement: 'jnsp', q6_frais: 'non', q7_avis: 'non', q5_commande_tel: 'oui' });
    expect(c.map((x) => x.questionId)).toEqual(['q6_frais', 'q8_paiement', 'q7_avis']);
    expect(c[1]?.text).toContain('« Je ne sais pas »');
  });

  it('complète avec « Pas testé », puis rien à corriger', () => {
    const c = pickConstats({ ...Object.fromEntries(['q1_page_pub', 'q2_ab_pub', 'q3_google', 'q5_commande_tel', 'q6_frais', 'q7_avis', 'q8_paiement', 'q9_outils', 'q10_sources', 'q11_roas', 'q12_abandon'].map((k) => [k, 'oui'])), q4_chatgpt: 'pas_teste' });
    expect(c.map((x) => x.questionId)).toEqual(['q4_chatgpt']);
    expect(pickConstats({})).toEqual([]);
    expect(NOTHING_TO_FIX).toMatch(/On vous le dit/);
  });
});
