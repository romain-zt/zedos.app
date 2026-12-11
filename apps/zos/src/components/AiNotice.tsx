import { Sparkles } from 'lucide-react';
import { AI_ACT_NOTICE } from '@/lib/zos/hooks';

/** Badge 1 ligne (AI Act art. 50). Le texte complet reste lisible par les lecteurs d'écran et au survol. */
export function AiNotice({ full = false }: { full?: boolean }) {
  return (
    <p role="note" title={AI_ACT_NOTICE} className="flex items-start gap-2 text-[12.5px] leading-snug text-[var(--zt-gris)]">
      <span aria-hidden className="mt-px inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full bg-[var(--zt-velours)] text-white">
        <Sparkles size={11} strokeWidth={1.75} />
      </span>
      {full ? <span>{AI_ACT_NOTICE}</span> : (
        <>
          <span aria-hidden>Assistant IA · textes générés automatiquement (AI Act art. 50)</span>
          <span className="sr-only">{AI_ACT_NOTICE}</span>
        </>
      )}
    </p>
  );
}
