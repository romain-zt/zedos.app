'use client';

import { Badge, Button, Card, CardContent, OptionCards, Surface, Textarea } from '@zedtech/zedkit-ui';
import { useId, useState } from 'react';
import { EXAMPLES, HOOK_INPUT_MAX, HOOK_STYLE_LABELS, HOOK_STYLES, type HookResult, type HookStyle } from '@/lib/zos/hooks';
import { AiNotice } from './AiNotice';

interface Props {
  signedIn: boolean;
  initialQuota?: { used: number; limit: number } | undefined;
}

const ERRORS: Record<string, string> = {
  quota_exceeded: 'Limite du jour atteinte. Elle revient demain à minuit (heure de Paris).',
  invalid_length: `Écrivez entre 8 et ${HOOK_INPUT_MAX} caractères.`,
};

export function HookTool({ signedIn, initialQuota }: Props) {
  const inputId = useId();
  const [text, setText] = useState('');
  const [style, setStyle] = useState<HookStyle>('direct');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HookResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState(initialQuota);
  const [redactions, setRedactions] = useState(0);

  async function generate() {
    setBusy(true);
    setError(null);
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

  return (
    <Surface variant="solid" elevation={1} radius="xl" padding="card" as="section" aria-labelledby={`${inputId}-title`} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${inputId}-title`} className="font-[family-name:var(--font-display)] text-lg font-semibold">Accroche et chapeau</h2>
        <div className="flex items-center gap-2">
          <Badge variant="soft-info">Assistant IA</Badge>
          {quota ? <Badge variant="soft-neutral">{quota.used}/{quota.limit} aujourd’hui</Badge> : null}
        </div>
      </div>

      <label htmlFor={inputId} className="text-sm font-medium">Collez l’URL ou décrivez votre produit / pub</label>
      <Textarea
        id={inputId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={HOOK_INPUT_MAX}
        rows={4}
        placeholder="Ex. : Bougies parfumées coulées à la main, cire de colza, 40 h de combustion."
      />
      <p className="text-xs text-[var(--color-grey)]">
        Avant l’envoi, les e-mails et numéros de téléphone sont retirés automatiquement. Une URL n’est pas visitée : décrivez le produit pour un meilleur résultat.
        {signedIn ? ' Vos générations sont conservées 90 jours, exportables et supprimables.' : ' Sans compte, rien de ce que vous écrivez n’est conservé.'}
      </p>

      <div className="flex flex-wrap gap-2" aria-label="Exemples">
        {EXAMPLES.map((ex) => (
          <Button key={ex.label} type="button" variant="outline" size="sm" onClick={() => setText(ex.input)}>
            {ex.label}
          </Button>
        ))}
      </div>

      <OptionCards
        label="Style"
        options={HOOK_STYLES.map((s) => ({ id: s, title: HOOK_STYLE_LABELS[s] }))}
        selected={[style]}
        onChange={(ids) => {
          const next = ids.find((id) => id !== style) ?? ids[0];
          if (next && (HOOK_STYLES as readonly string[]).includes(next)) setStyle(next as HookStyle);
        }}
        className="grid grid-cols-3 gap-2"
      />

      <AiNotice />

      <Button type="button" onClick={generate} disabled={busy || text.trim().length < 8}>
        {busy ? 'Génération…' : 'Proposer une accroche'}
      </Button>

      {error ? <p role="alert" className="text-sm text-[hsl(var(--destructive))]">{error}</p> : null}

      {result ? (
        <Card size="sm" aria-live="polite">
          <CardContent className="flex flex-col gap-2 pt-4">
            <p className="font-mono text-[11px] uppercase tracking-wide text-[var(--color-grey)]">
              {result.mode === 'ai' ? 'Proposition de l’assistant IA' : 'Mode démo (gabarit sans IA, modèle non branché)'}
              {redactions > 0 ? ` · ${redactions} donnée(s) personnelle(s) retirée(s)` : ''}
            </p>
            <p className="text-base font-semibold">{result.accroche}</p>
            <p className="text-sm">{result.chapeau}</p>
            <p className="text-xs text-[var(--color-grey)]">{result.accroche.length} caractères dans l’accroche (125 visibles avant « Voir plus »).</p>
          </CardContent>
        </Card>
      ) : null}
    </Surface>
  );
}
