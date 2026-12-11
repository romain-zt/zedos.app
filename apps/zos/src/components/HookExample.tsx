import { Surface } from '@zedtech/zedkit-ui';
import { ArrowDown } from 'lucide-react';

/** Exemple illustratif avant/après, visible sans rien taper (orchestration v3 §4.4). */
export const EXAMPLE_BEFORE = 'Découvrez notre nouvelle collection de plaids, faits avec amour dans notre atelier !';
export const EXAMPLE_AFTER = 'Un plaid qui ne bouloche pas, même après un hiver sur le canapé.';

export function HookExample() {
  return (
    <Surface variant="solid" elevation={0} radius="xl" as="section" aria-label="Exemple d’accroche, avant et après" className="flex flex-col gap-2.5 border-[var(--zt-trait)] bg-white p-4">
      <p className="zt-label">Exemple · illustratif</p>
      <div className="flex flex-col gap-1">
        <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-wide text-[var(--zt-gris)]">Avant</span>
        <p className="text-[15px] leading-snug text-[var(--zt-gris)] line-through decoration-[var(--zt-trait)]">« {EXAMPLE_BEFORE} »</p>
      </div>
      <ArrowDown aria-hidden size={16} strokeWidth={1.75} className="text-[var(--zt-bois)]" />
      <div className="flex flex-col gap-1">
        <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-wide text-[var(--zt-velours)]">Après</span>
        <p className="zt-display text-[18px] leading-[1.25]">« {EXAMPLE_AFTER} »</p>
      </div>
    </Surface>
  );
}
