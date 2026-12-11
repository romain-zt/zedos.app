'use client';

import { Button, Surface, Textarea } from '@zedtech/zedkit-ui';
import { BookOpen, Check, Copy, Heart, Sparkles, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { EXAMPLES, HOOK_INPUT_MAX, HOOK_INPUT_MIN, HOOK_STYLE_LABELS, HOOK_STYLES, type HookResult, type HookStyle } from '@/lib/zos/hooks';
import { AiNotice } from './AiNotice';
import { SegmentedPills } from './ui/controls';

interface Props {
  signedIn: boolean;
  initialQuota?: { used: number; limit: number } | undefined;
  /** Titre visible (accueil) ; absent dans le tableau de bord où la section porte déjà son étiquette. */
  title?: string;
  labelledBy?: string;
  /** Sous-titre sous le titre (accueil). */
  subtitle?: string;
  /** Contenu affiché entre le titre et le champ (accueil : exemple avant/après). */
  intro?: React.ReactNode;
  /** Version resserrée pour le tableau de bord. */
  compact?: boolean;
}

const ERRORS: Record<string, string> = {
  quota_exceeded: 'Limite du jour atteinte. Elle revient demain à minuit (heure de Paris).',
  invalid_length: `Écrivez entre ${HOOK_INPUT_MIN} et ${HOOK_INPUT_MAX} caractères.`,
};

const STYLE_ICONS: Record<HookStyle, LucideIcon> = {
  emotion: Heart,
  direct: Zap,
  recit: BookOpen,
};

const STYLE_HINTS: Record<HookStyle, string> = {
  emotion: 'Un moment vécu',
  direct: 'Le bénéfice d’abord',
  recit: 'Avant, après',
};

export function HookTool({ signedIn, initialQuota, title, subtitle, intro, labelledBy, compact = false }: Props) {
  const inputId = useId();
  const [text, setText] = useState('');
  const [style, setStyle] = useState<HookStyle>('direct');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HookResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState(initialQuota);
  const [redactions, setRedactions] = useState(0);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch('/api/tools/hooks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, style }) });
      const data = (await res.json()) as { result?: HookResult; quota?: { used: number; limit: number }; redactions?: number; error?: string };
      if (data.quota) setQuota(data.quota);
      if (!res.ok || !data.result) {
        setError(ERRORS[data.error ?? ''] ?? 'La génération n’a pas abouti. Réessayez dans un instant.');
        return;
      }
      setResult(data.result);
      setRedactions(data.redactions ?? 0);
    } catch {
      setError('Connexion impossible. Vérifiez votre réseau.');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(`${result.accroche}\n\n${result.chapeau}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={compact ? 'flex flex-col gap-4' : 'flex flex-col gap-5'} role="group" aria-labelledby={labelledBy}>
      {title ? (
        <div className="flex flex-col gap-2">
          <h1 className="zt-display text-[28px] leading-[1.08]">{title}</h1>
          <p className="text-[15px] leading-snug text-[var(--zt-gris)]">{subtitle ?? 'Décrivez votre produit, choisissez un ton.'}</p>
        </div>
      ) : null}
      {intro}

      <div className="flex flex-col gap-2.5">
        <label htmlFor={inputId} className="sr-only">Décrivez votre produit ou votre pub</label>
        <Textarea
          id={inputId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={HOOK_INPUT_MAX}
          rows={4}
          placeholder="Ex. : bougies coulées à la main, cire de colza, 40 h de combustion"
          className={compact ? 'zt-textarea zt-textarea-compact' : 'zt-textarea'}
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Exemples à essayer">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setText(ex.input)}
              className="zt-press inline-flex min-h-[36px] items-center rounded-full border border-[var(--zt-trait)] bg-white px-3.5 text-[13.5px] text-[var(--zt-velours)] hover:border-[var(--zt-velours)]"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className="zt-label" id={`${inputId}-style`}>Ton</p>
        <SegmentedPills
          label="Ton de l’accroche"
          options={HOOK_STYLES.map((s) => ({ value: s, label: HOOK_STYLE_LABELS[s], hint: STYLE_HINTS[s], icon: STYLE_ICONS[s] }))}
          value={style}
          onChange={setStyle}
        />
      </div>

      <div className="flex flex-col gap-3">
        <Button type="button" onClick={generate} disabled={busy || text.trim().length < HOOK_INPUT_MIN} className="zt-cta zt-press">
          <Sparkles aria-hidden size={18} strokeWidth={1.75} />
          {busy ? 'Génération…' : 'Proposer une accroche'}
        </Button>
        <div className="flex items-start justify-between gap-3">
          <AiNotice />
          {quota ? <span className="flex-none font-[family-name:var(--font-mono)] text-[11.5px] text-[var(--zt-gris)]">{quota.used}/{quota.limit} auj.</span> : null}
        </div>

      </div>

      {error ? <p role="alert" className="text-[14px] text-[var(--zt-rouge)]">{error}</p> : null}

      {result ? (
        <Surface variant="solid" elevation={0} radius="xl" as="article" aria-live="polite" className="flex flex-col gap-3 border-[var(--zt-trait)] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="zt-label zt-label-velours">{result.mode === 'ai' ? 'Proposition · Assistant IA' : 'Proposition · Mode démo'}</p>
            <button type="button" onClick={copy} className="zt-press inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--zt-trait)] px-3 text-[13px] font-medium text-[var(--zt-encre)] hover:border-[var(--zt-velours)]">
              {copied ? <Check aria-hidden size={14} strokeWidth={1.75} /> : <Copy aria-hidden size={14} strokeWidth={1.75} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
          <p className="zt-display text-[20px] leading-[1.2]">{result.accroche}</p>
          <p className="text-[15px] leading-relaxed text-[var(--zt-encre-douce)]">{result.chapeau}</p>
          <div className="zt-rule" aria-hidden />
          <p className="text-[12.5px] leading-snug text-[var(--zt-gris)]">
            {result.accroche.length}/125 caractères visibles avant « Voir plus ».
            {result.mode === 'demo' ? ' Gabarit sans IA : modèle pas encore branché.' : ''}
            {redactions > 0 ? ` ${redactions} donnée(s) personnelle(s) retirée(s).` : ''}
          </p>
        </Surface>
      ) : null}

      <p className="text-[12.5px] leading-snug text-[var(--zt-gris)]">
        {signedIn
          ? 'E-mails et téléphones retirés avant l’envoi. Une URL n’est pas visitée. Conservé 90 jours, exportable et supprimable.'
          : `Assistant IA · ${quota?.limit ?? 3} essais par jour sans compte · rien n’est conservé · e-mails et téléphones retirés avant l’envoi.`}
      </p>
    </div>
  );
}
