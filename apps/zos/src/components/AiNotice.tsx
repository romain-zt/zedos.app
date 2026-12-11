import { AI_ACT_NOTICE } from '@/lib/zos/hooks';

export function AiNotice() {
  return (
    <p role="note" className="flex items-start gap-2 text-xs text-[var(--color-grey)]">
      <span aria-hidden className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-velvet)] text-[10px] font-bold text-white">IA</span>
      <span>{AI_ACT_NOTICE}</span>
    </p>
  );
}
