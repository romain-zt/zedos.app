import { describe, expect, it } from 'vitest';
import { orient, PORTES, REACHAT_NOTE } from '@/lib/zos/constats';
import { normalizeShopUrl, readProfile, type Profile } from '@/lib/zos/profile';
import { upgradeAnswers, type ScoredAnswers } from '@/lib/zos/questions';
import { computeScore } from '@/lib/zos/scoring';
import { computeSeuil, parseDecimal } from '@/lib/zos/seuil';
import { planFiches } from '@/lib/zos/sequence';

const P = (p: Partial<Profile> = {}): Profile => ({ taille: null, priorite: null, derniereFois: null, url: null, ...p });
/** Base : tout va bien (aucun constat). */
const OK: ScoredAnswers = {
  q1_page_pub: 'fiche_produit', q2_ab_pub: 'oui', q3_google: 'oui', q4_chatgpt: 'oui',
  q5_commande_tel: 'ce_mois', q6_frais: 'oui', q7_avis: 'oui', q8_paiement: 'oui',
  q9_purchase: 'oui', q10_sources: 'oui', q11_seuil: 'oui', q12_abandon: 'oui',
};
const ids = (a: ScoredAnswers, p?: Partial<Profile>) => orient({ ...OK, ...a }, P(p)).constats.map((c) => c.id);

describe('5 règles croisées (orchestration v3 §2.3)', () => {
  it('q1 accueil × q11 Non → seuil d’abord, et ni q1 ni q11 ne reviennent en constat simple', () => {
    const o = orient({ ...OK, q1_page_pub: 'accueil', q11_seuil: 'non' }, P());
    expect(o.constats.map((c) => c.id)).toEqual(['x_accueil_sans_seuil']);
    expect(o.constats[0]).toMatchObject({ kind: 'croise', fiche: 3, questionIds: ['q1_page_pub', 'q11_seuil'] });
    expect(o.constats[0]?.text).toContain('1 € de pub doit rapporter');
  });

  it('q1 accueil seul (q11 Oui) → constat simple, pas la règle', () => {
    expect(ids({ q1_page_pub: 'accueil' })).toEqual(['q1_page_pub']);
  });

  it('q6 Non × q8 Non ou JNSP → frais + paiement (Baymard sourcé)', () => {
    for (const q8 of ['non', 'jnsp'] as const) {
      const o = orient({ ...OK, q6_frais: 'non', q8_paiement: q8 }, P());
      expect(o.constats.map((c) => c.id)).toEqual(['x_frais_et_paiement']);
      expect(o.constats[0]?.text).toMatch(/Baymard : 40 % frais en plus, 9 % moyens de paiement/);
    }
    // q6 « Pas vérifié » ne déclenche pas la règle (elle exige un « Non » constaté) : deux constats simples.
    expect(ids({ q6_frais: 'pas_teste', q8_paiement: 'non' })).toEqual(['q6_frais', 'q8_paiement']);
  });

  it('q9 × q10 Non/JNSP → mesure à l’aveugle', () => {
    expect(ids({ q9_purchase: 'jnsp', q10_sources: 'non' })).toEqual(['x_mesure_aveugle']);
    expect(ids({ q9_purchase: 'pas_de_pub', q10_sources: 'non' })).toEqual(['q10_sources']);
  });

  it('q2 Non × q1 fiche/page dédiée → la page tient la promesse, le gain est dans les 125 caractères', () => {
    const o = orient({ ...OK, q2_ab_pub: 'non', q1_page_pub: 'page_dediee' }, P());
    expect(o.constats.map((c) => c.id)).toEqual(['x_page_tient_promesse']);
    expect(o.constats[0]?.text).toContain('125 premiers caractères');
    expect(ids({ q2_ab_pub: 'non', q1_page_pub: 'accueil' })).toEqual(['q1_page_pub', 'q2_ab_pub']);
  });

  it('q5 Jamais → commande témoin ; « Il y a plus longtemps » → constat simple', () => {
    expect(ids({ q5_commande_tel: 'jamais' })).toEqual(['x_jamais_commande']);
    expect(ids({ q5_commande_tel: 'plus_longtemps' })).toEqual(['q5_commande_tel']);
  });

  it('règles croisées d’abord, puis l’ordre simple, 3 points maximum', () => {
    const o = orient({ ...OK, q1_page_pub: 'accueil', q11_seuil: 'non', q5_commande_tel: 'jamais', q7_avis: 'non', q3_google: 'non' }, P());
    expect(o.constats.map((c) => c.id)).toEqual(['x_accueil_sans_seuil', 'x_jamais_commande', 'q7_avis']);
  });
});

describe('Taille (q13), priorité (q14), porte (q16)', () => {
  it('moins de 100 commandes : avant/après, jamais « deux versions » en parallèle', () => {
    const small = orient({ ...OK, q2_ab_pub: 'non', q1_page_pub: 'fiche_produit' }, P({ taille: 'moins_100' })).constats[0]!;
    const big = orient({ ...OK, q2_ab_pub: 'non', q1_page_pub: 'fiche_produit' }, P({ taille: 'plus_500' })).constats[0]!;
    expect(small.test).toContain('avant/après');
    expect(small.test).not.toMatch(/deux versions/);
    expect(big.test).toContain('les deux versions');
  });

  it('priorité « Plus de visiteurs » : la pub et la visibilité passent devant le panier (après les règles croisées)', () => {
    const a: ScoredAnswers = { ...OK, q7_avis: 'non', q3_google: 'non', q12_abandon: 'jnsp' };
    expect(orient(a, P()).constats.map((c) => c.id)).toEqual(['q7_avis', 'q12_abandon', 'q3_google']);
    expect(orient(a, P({ priorite: 'visiteurs' })).constats.map((c) => c.id)).toEqual(['q3_google', 'q7_avis', 'q12_abandon']);
  });

  it('priorité « Que les clients reviennent » : défaut avoué', () => {
    expect(orient(OK, P({ priorite: 'reachat' })).priorityNote).toBe(REACHAT_NOTE);
    expect(orient(OK, P({ priorite: 'conversion' })).priorityNote).toBeNull();
  });

  it('porte selon la dernière fois ; « pas encore de commandes » prime ; rien sinon (pas de forcing)', () => {
    expect(orient(OK, P({ derniereFois: 'seul' })).porte).toBe(PORTES.seul);
    expect(orient(OK, P({ derniereFois: 'appli' })).porte).toBe(PORTES.appli);
    expect(orient(OK, P({ derniereFois: 'paye' })).porte).toBe(PORTES.paye);
    expect(orient(OK, P({ derniereFois: 'paye', taille: 'aucune' })).porte).toBe(PORTES.aucune);
    expect(orient(OK, P({ derniereFois: 'pas_encore' })).porte).toBeNull();
    expect(orient(OK, P()).porte).toBeNull();
  });

  it('lit le profil depuis les libellés Tally v3', () => {
    expect(readProfile({ q13_taille: 'Pas encore de commandes', q14_priorite: 'Que les clients reviennent', q16_derniere_fois: 'En payant quelqu’un', q17_url: 'https://maboutique.fr' }))
      .toEqual({ taille: 'aucune', priorite: 'reachat', derniereFois: 'paye', url: 'https://maboutique.fr' });
    expect(readProfile({ q13_taille: 'Je gère des boutiques pour d’autres', q16_derniere_fois: 'Avec une appli ou un outil' })).toMatchObject({ taille: 'agence', derniereFois: 'appli' });
    expect(readProfile(null)).toEqual(P());
  });

  it('URL boutique : origine https seulement, rien d’autre', () => {
    expect(normalizeShopUrl('http://Shop.example.com/a?b=1')).toBe('https://shop.example.com');
    expect(normalizeShopUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeShopUrl('localhost')).toBeNull();
  });
});

describe('Compatibilité des réponses stockées v1', () => {
  it('q9_outils → q9_purchase, q11_roas → q11_seuil ; le score reste identique', () => {
    const v1 = { q9_outils: 'non', q11_roas: 'oui', q6_frais: 'oui', inconnu: 'oui', q7_avis: 'bizarre' };
    const up = upgradeAnswers(v1);
    expect(up).toEqual({ q9_purchase: 'non', q11_seuil: 'oui', q6_frais: 'oui' });
    expect(computeScore(up).pillars.p3.points).toBe(1);
  });
});

describe('Seuil (1 ÷ marge)', () => {
  it('marge 40 %, panier 45 €, clic 0,60 € → 2,50 € de ventes par € ; 1 commande toutes les 30 visites', () => {
    expect(computeSeuil({ margePct: 40, panier: 45, cpc: 0.6 })).toEqual({ ok: true, ventesParEuro: 2.5, visitesParCommande: 30, conversionPct: 3.33 });
  });
  it('arrondi prudent vers le bas, saisies à la française', () => {
    const r = computeSeuil({ margePct: parseDecimal('35 %'), panier: parseDecimal('52,90'), cpc: parseDecimal('0,45 €') });
    expect(r.ok && r.visitesParCommande).toBe(41);
    expect(r.ok && r.ventesParEuro).toBe(2.86);
  });
  it('refuse les saisies impossibles et signale le cas intenable', () => {
    expect(computeSeuil({ margePct: 0, panier: 10, cpc: 1 })).toEqual({ ok: false, error: 'marge' });
    expect(computeSeuil({ margePct: 30, panier: Number.NaN, cpc: 1 })).toEqual({ ok: false, error: 'panier' });
    expect(computeSeuil({ margePct: 30, panier: 10, cpc: 0 })).toEqual({ ok: false, error: 'cpc' });
    expect(computeSeuil({ margePct: 10, panier: 5, cpc: 1 })).toEqual({ ok: false, error: 'intenable' });
  });
});

describe('Séquence des 4 fiches espacées (planification seule)', () => {
  const start = new Date('2026-12-14T09:00:00Z');
  it('J0 fiche du point 1, J+2 point 2, J+4 point 3, J+7 « en règle »', () => {
    const { constats } = orient({ ...OK, q1_page_pub: 'accueil', q11_seuil: 'non', q5_commande_tel: 'jamais', q2_ab_pub: 'non' }, P());
    const plan = planFiches(constats, start);
    expect(plan.map((f) => [f.day, f.fiche])).toEqual([[0, 3], [2, 2], [4, 1], [7, 4]]);
    expect(plan[3]?.title).toBe('Votre boutique est-elle en règle ?');
    expect(plan[1]?.at).toBe('2026-12-16T09:00:00.000Z');
  });
  it('pas de doublon de fiche : complète dans l’ordre 1 → 3', () => {
    const { constats } = orient({ ...OK, q6_frais: 'non', q7_avis: 'non', q8_paiement: 'oui' }, P());
    expect(planFiches(constats, start).map((f) => f.fiche)).toEqual([2, 1, 3, 4]);
    expect(planFiches([], start).map((f) => f.fiche)).toEqual([1, 2, 3, 4]);
  });
});
