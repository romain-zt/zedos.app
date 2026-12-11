/**
 * Calcul du seuil (orchestration v3 §2.1, le simulateur du 8 déc.) : aucun chiffre externe.
 * seuil = 1 ÷ marge ; conversion nécessaire = coût du clic ÷ (panier × marge) ; N = 1 ÷ conversion.
 * Calcul fait dans le navigateur : rien n'est envoyé ni stocké côté serveur.
 */
export interface SeuilInput {
  /** Marge après produit et livraison, en % (ex. 40). */
  margePct: number;
  /** Panier moyen, en €. */
  panier: number;
  /** Coût d'un clic sur la pub, en €. */
  cpc: number;
}

export type SeuilResult =
  | { ok: true; ventesParEuro: number; visitesParCommande: number; conversionPct: number }
  | { ok: false; error: 'marge' | 'panier' | 'cpc' | 'intenable' };

export function parseDecimal(raw: string): number {
  const v = raw.replace(/\s/g, '').replace(',', '.').replace(/[€%]/g, '');
  return v === '' ? Number.NaN : Number(v);
}

export function computeSeuil({ margePct, panier, cpc }: SeuilInput): SeuilResult {
  if (!Number.isFinite(margePct) || margePct <= 0 || margePct > 100) return { ok: false, error: 'marge' };
  if (!Number.isFinite(panier) || panier <= 0) return { ok: false, error: 'panier' };
  if (!Number.isFinite(cpc) || cpc <= 0) return { ok: false, error: 'cpc' };
  const m = margePct / 100;
  const margeParCommande = panier * m;
  // Une commande ne couvre même pas un clic : aucun taux de conversion ne suffit.
  if (margeParCommande < cpc) return { ok: false, error: 'intenable' };
  return {
    ventesParEuro: Math.round((1 / m) * 100) / 100,
    // Arrondi vers le bas : on reste du côté prudent (plus de commandes nécessaires, pas moins).
    visitesParCommande: Math.floor(margeParCommande / cpc),
    conversionPct: Math.round((cpc / margeParCommande) * 10000) / 100,
    ok: true,
  };
}

export const formatEuro = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
