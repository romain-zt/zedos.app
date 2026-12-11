'use client';

import { Input } from '@zedtech/zedkit-ui';
import { Calculator } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { computeSeuil, formatEuro, parseDecimal } from '@/lib/zos/seuil';

const STORAGE_KEY = 'zos:seuil:v1';
type Fields = { marge: string; panier: string; cpc: string };

const ERRORS = {
  marge: 'Indiquez votre marge en %, entre 1 et 100.',
  panier: 'Indiquez votre panier moyen en €.',
  cpc: 'Indiquez le coût d’un clic en €.',
  intenable: 'Avec ces chiffres, une commande ne rapporte même pas le prix d’un clic : aucun taux de conversion ne suffit. C’est le premier point à revoir.',
} as const;

/** Calcul du seuil, dans le navigateur. Les chiffres restent sur ce téléphone (stockage local), rien n'est envoyé. */
export function SeuilCalculator() {
  const id = useId();
  const [f, setF] = useState<Fields>({ marge: '', panier: '', cpc: '' });

  useEffect(() => {
    // Pré-remplissage depuis ce téléphone uniquement (API navigateur, absente au rendu serveur), après l'hydratation.
    const t = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setF({ marge: '', panier: '', cpc: '', ...(JSON.parse(saved) as Partial<Fields>) });
      } catch {
        /* stockage local indisponible : on reste vide */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function update(k: keyof Fields, v: string) {
    const next = { ...f, [k]: v.slice(0, 12) };
    setF(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* rien */
    }
  }

  const filled = f.marge && f.panier && f.cpc;
  const r = filled ? computeSeuil({ margePct: parseDecimal(f.marge), panier: parseDecimal(f.panier), cpc: parseDecimal(f.cpc) }) : null;
  const field = (k: keyof Fields, label: string, unit: string, placeholder: string) => (
    <label htmlFor={`${id}-${k}`} className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium leading-tight text-[var(--zt-encre)]">{label}</span>
      <span className="relative">
        <Input
          id={`${id}-${k}`}
          inputMode="decimal"
          autoComplete="off"
          value={f[k]}
          onChange={(e) => update(k, e.target.value)}
          placeholder={placeholder}
          className="h-12 rounded-[12px] border-[var(--zt-trait)] bg-white pl-3.5 pr-8 text-[16px]"
        />
        <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-[family-name:var(--font-mono)] text-[13px] text-[var(--zt-gris)]">{unit}</span>
      </span>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {field('marge', 'Votre marge', '%', '40')}
        {field('panier', 'Panier moyen', '€', '45')}
        {field('cpc', 'Coût d’un clic', '€', '0,60')}
      </div>
      <p className="text-[12.5px] leading-snug text-[var(--zt-gris)]">Marge après produit et livraison. Le coût d’un clic se lit dans votre gestionnaire de pub.</p>
      <div aria-live="polite" className="rounded-r-[10px] border-l-[3px] border-[var(--zt-velours)] bg-[var(--zt-etabli)] px-3.5 py-3">
        <p className="zt-label zt-label-velours flex items-center gap-1.5">
          <Calculator aria-hidden size={13} strokeWidth={1.75} />
          Simulation
        </p>
        {r?.ok ? (
          <p className="mt-1 text-[15px] leading-snug text-[var(--zt-encre)]">
            1 € de pub doit rapporter <strong>{formatEuro(r.ventesParEuro)} €</strong> de ventes. Soit <strong>1 commande toutes les {r.visitesParCommande} visites</strong> venues de la pub, juste pour ne rien perdre sur la première commande.
          </p>
        ) : r ? (
          <p className="mt-1 text-[14px] leading-snug text-[var(--zt-encre)]">{ERRORS[r.error]}</p>
        ) : (
          <p className="mt-1 text-[14px] leading-snug text-[var(--zt-encre-douce)]">Seuil = 1 ÷ marge. Remplissez les 3 champs : le résultat s’affiche ici.</p>
        )}
      </div>
      <p className="text-[12.5px] leading-snug text-[var(--zt-gris)]">Simulation avec vos chiffres. Rien n’est envoyé ni enregistré sur nos serveurs. Le réachat peut changer le calcul : c’est à vérifier avec vos ventes.</p>
    </div>
  );
}
