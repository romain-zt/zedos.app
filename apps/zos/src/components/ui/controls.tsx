'use client';

import { cn } from '@zedtech/zedkit-ui';
import { Check, ChevronDown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/* Contrôles tactiles ZOS v2 : aucun <input type="radio|checkbox"> ni <select> natif. ARIA complet, cibles ≥ 44 px. */

export function CheckMark({ checked, locked = false }: { checked: boolean; locked?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-[22px] w-[22px] flex-none items-center justify-center rounded-[6px] border-[1.6px]',
        checked
          ? locked
            ? 'border-[var(--zt-trait)] bg-[var(--zt-etabli)] text-[var(--zt-velours)]'
            : 'border-[var(--zt-velours)] bg-[var(--zt-velours)] text-white'
          : 'border-[var(--zt-encre)] bg-white text-transparent',
      )}
    >
      <Check aria-hidden size={15} strokeWidth={2.25} />
    </span>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  icon?: LucideIcon;
}

/** Sélecteur segmenté accessible (role="radiogroup", flèches gauche/droite). */
export function SegmentedPills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + options.length) % options.length;
    const opt = options[next];
    if (!opt) return;
    onChange(opt.value);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              'zt-press flex min-h-[60px] flex-col items-start justify-center gap-0.5 rounded-[14px] border px-3 py-2.5 text-left',
              active ? 'border-[var(--zt-velours)] bg-[var(--zt-velours)] text-white' : 'border-[var(--zt-trait)] bg-white text-[var(--zt-encre)] hover:border-[var(--zt-gris)]',
            )}
          >
            <span className="flex items-center gap-1.5 text-[15px] font-semibold leading-tight">
              {o.icon ? <o.icon aria-hidden size={15} strokeWidth={1.75} className={active ? 'text-[var(--zt-bois-clair)]' : 'text-[var(--zt-velours)]'} /> : null}
              {o.label}
            </span>
            {o.hint ? <span className={cn('text-[11.5px] leading-tight', active ? 'text-white/75' : 'text-[var(--zt-gris)]')}>{o.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Ligne d'étape cochable (role="checkbox"). Les étapes verrouillées sont affichées « Fait », non modifiables. */
export function StepRow({
  index,
  label,
  checked,
  locked,
  onToggle,
}: {
  index: number;
  label: string;
  checked: boolean;
  locked: boolean;
  onToggle: (next: boolean) => void;
}) {
  const body = (
    <>
      <CheckMark checked={checked} locked={locked} />
      <span className="flex min-w-0 flex-1 items-baseline gap-2.5">
        <span className="w-5 flex-none font-[family-name:var(--font-mono)] text-[12px] text-[var(--zt-gris)]">{String(index).padStart(2, '0')}</span>
        <span className={cn('text-[15px] leading-snug', locked ? 'text-[var(--zt-gris)]' : checked ? 'text-[var(--zt-encre)] line-through decoration-[var(--zt-trait)]' : 'text-[var(--zt-encre)]')}>
          {label}
        </span>
      </span>
      {locked ? <span className="zt-label zt-label-velours flex-none">Fait</span> : null}
    </>
  );
  if (locked) {
    return (
      <div role="checkbox" aria-checked={checked} aria-disabled="true" aria-label={`${label} — fait pendant le diagnostic`} className="flex min-h-[48px] items-center gap-3 py-2">
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
      className="zt-press -mx-2 flex min-h-[52px] w-[calc(100%+1rem)] items-center gap-3 rounded-[12px] px-2 py-2 text-left hover:bg-[var(--zt-etabli)]"
    >
      {body}
    </button>
  );
}

/** Interrupteur accessible (role="switch"). */
export function ToggleSwitch({ checked, onChange, children, id }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; id: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="zt-press flex min-h-[56px] w-full items-center justify-between gap-4 text-left"
    >
      <span className="text-[15px] leading-snug text-[var(--zt-encre)]">{children}</span>
      <span
        aria-hidden
        className={cn('relative h-[30px] w-[50px] flex-none rounded-full border transition-colors', checked ? 'border-[var(--zt-velours)] bg-[var(--zt-velours)]' : 'border-[var(--zt-trait)] bg-[var(--zt-etabli)]')}
      >
        <span className={cn('absolute top-[2px] h-[24px] w-[24px] rounded-full bg-white shadow-sm transition-[left]', checked ? 'left-[22px]' : 'left-[2px]')} />
      </span>
    </button>
  );
}

/** Étiquette de section mono « 01 · PROGRESSION ». */
export function SectionLabel({ n, children, id }: { n: number; children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="zt-label flex items-center gap-2">
      <span>{String(n).padStart(2, '0')}</span>
      <span aria-hidden className="text-[var(--zt-trait)]">·</span>
      <span>{children}</span>
    </h2>
  );
}

/** Repli/dépli sans <details> natif, avec chevron. */
export function Disclosure({ open, onToggle, children, controls }: { open: boolean; onToggle: () => void; children: ReactNode; controls: string }) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} onClick={onToggle} className="zt-press flex min-h-[44px] w-full items-center justify-between gap-3 text-left text-[14px] font-medium text-[var(--zt-velours)]">
      <span>{children}</span>
      <ChevronDown aria-hidden size={18} strokeWidth={1.75} className={cn('flex-none transition-transform', open && 'rotate-180')} />
    </button>
  );
}
