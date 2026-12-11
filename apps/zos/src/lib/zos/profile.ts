/** Lecture des réponses non notées (q13–q18) en valeurs internes. Tolère les libellés v1. */
export type Taille = 'aucune' | 'moins_100' | '100_500' | 'plus_500' | 'agence';
export type Priorite = 'visiteurs' | 'conversion' | 'reachat';
export type DerniereFois = 'seul' | 'appli' | 'paye' | 'pas_encore';

export interface Profile {
  taille: Taille | null;
  priorite: Priorite | null;
  derniereFois: DerniereFois | null;
  url: string | null;
}

const simplify = (raw: string) => raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").trim();
const first = (v: unknown): string | null => (typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : null);

export function normalizeTaille(raw: string): Taille | null {
  const v = simplify(raw);
  if (v.startsWith('pas encore')) return 'aucune';
  if (v.startsWith('moins de 100')) return 'moins_100';
  if (v.startsWith('100 a 500') || v.startsWith('100-500')) return '100_500';
  if (v.startsWith('plus de 500')) return 'plus_500';
  if (v.includes('pour d\'autres') || v.includes('agence')) return 'agence';
  return null;
}

export function normalizePriorite(raw: string): Priorite | null {
  const v = simplify(raw);
  if (v.includes('reviennent') || v.includes('reachat')) return 'reachat';
  if (v.includes('achetent') || v.includes('conversion')) return 'conversion';
  if (v.includes('visiteurs') || v.includes('trafic')) return 'visiteurs';
  return null;
}

export function normalizeDerniereFois(raw: string): DerniereFois | null {
  const v = simplify(raw);
  if (v.startsWith('seul')) return 'seul';
  if (v.includes('appli') || v.includes('outil')) return 'appli';
  if (v.includes('payant')) return 'paye';
  if (v.startsWith('pas encore')) return 'pas_encore';
  return null;
}

/** URL de boutique facultative : http(s) ou nom de domaine, jamais visitée. Renvoie l'origine normalisée ou null. */
export function normalizeShopUrl(raw: string): string | null {
  const t = raw.trim().slice(0, 200);
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname)) return null;
    return `https://${u.hostname.toLowerCase()}`;
  } catch {
    return null;
  }
}

export function readProfile(study: Record<string, unknown> | null | undefined): Profile {
  const s = study ?? {};
  const t = first(s.q13_taille);
  const p = first(s.q14_priorite);
  const d = first(s.q16_derniere_fois);
  const u = first(s.q17_url);
  return {
    taille: t ? normalizeTaille(t) : null,
    priorite: p ? normalizePriorite(p) : null,
    derniereFois: d ? normalizeDerniereFois(d) : null,
    url: u ? normalizeShopUrl(u) : null,
  };
}
