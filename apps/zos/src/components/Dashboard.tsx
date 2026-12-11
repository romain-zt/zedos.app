'use client';

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, ProgressBar, Surface, Switch } from '@zedtech/zedkit-ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { NOTHING_TO_FIX } from '@/lib/zos/constats';
import { LEVEL_LABELS, LEVEL_TEXTS, SCORE_EXPLANATION } from '@/lib/zos/scoring';
import type { DashboardData } from '@/server/service';
import { HookTool } from './HookTool';

export function Dashboard({ initial }: { initial: DashboardData }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [marketing, setMarketing] = useState(initial.account.marketingOptIn);
  const [error, setError] = useState<string | null>(null);

  async function toggle(stepKey: number, done: boolean) {
    setError(null);
    const res = await fetch('/api/dashboard/steps', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stepKey, done }) });
    if (res.ok) setData((await res.json()) as DashboardData);
    else setError('L’étape n’a pas pu être enregistrée.');
  }

  async function toggleMarketing(optIn: boolean) {
    const res = await fetch('/api/account/marketing', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ optIn }) });
    if (res.ok) setMarketing(optIn);
  }

  async function deleteAccount() {
    if (!window.confirm('Supprimer votre compte et vos données ? Cette action est définitive.')) return;
    const res = await fetch('/api/account', { method: 'DELETE' });
    if (res.ok) {
      router.replace('/');
      router.refresh();
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/');
    router.refresh();
  }

  const s = data.score;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">
        {data.account.firstName ? `${data.account.firstName}, votre boutique étape par étape` : 'Votre boutique, étape par étape'}
      </h1>

      <Surface variant="solid" elevation={1} radius="xl" padding="card" as="section" aria-labelledby="progress-title" className="flex flex-col gap-3">
        <h2 id="progress-title" className="font-semibold">{data.doneCount} étapes sur 10 faites</h2>
        <ProgressBar value={data.doneCount} max={10} label="Progression du parcours Du clic à la commande" />
        <ul className="flex flex-col gap-2">
          {data.steps.map((st) => (
            <li key={st.key} className="flex items-start gap-3">
              <Checkbox
                id={`step-${st.key}`}
                checked={st.done}
                disabled={st.locked}
                onCheckedChange={(v) => toggle(st.key, v === true)}
                aria-describedby={st.locked ? `step-${st.key}-lock` : undefined}
              />
              <label htmlFor={`step-${st.key}`} className={st.done ? 'text-sm' : 'text-sm text-[var(--color-grey)]'}>
                {st.key}. {st.label}
                {st.locked ? <span id={`step-${st.key}-lock`} className="ml-2 font-mono text-[11px] text-[var(--color-grey)]">fait (diagnostic)</span> : null}
              </label>
            </li>
          ))}
        </ul>
        {error ? <p role="alert" className="text-sm">{error}</p> : null}
      </Surface>

      {s ? (
        <Card>
          <CardHeader><CardTitle>Votre score, étape par étape</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {Object.values(s.pillars).map((p) => (
              <div key={p.pillar} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span>{p.label} : <strong>{p.points} sur {p.max}</strong></span>
                  <Badge variant={p.level === 'solide' ? 'soft-success' : p.level === 'en_route' ? 'soft-info' : 'soft-warning'}>{LEVEL_LABELS[p.level]}</Badge>
                </div>
                <p className="text-xs text-[var(--color-grey)]">{LEVEL_TEXTS[p.level]}</p>
              </div>
            ))}
            <details className="text-sm">
              <summary className="cursor-pointer">Comment ce score est calculé</summary>
              <p className="mt-2 text-[var(--color-grey)]">{SCORE_EXPLANATION}</p>
            </details>
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm">Aucune réponse à l’étude n’est rattachée à ce compte.</p>
      )}

      <Card>
        <CardHeader><CardTitle>Par où commencer</CardTitle></CardHeader>
        <CardContent>
          {data.constats.length === 0 ? (
            <p className="text-sm">{NOTHING_TO_FIX}</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {data.constats.map((c, i) => (
                <li key={c.questionId} className="text-sm">
                  <p><strong>{i + 1}.</strong> {c.text}</p>
                  <p className="text-[var(--color-grey)]"><em>Test {c.testDuration}</em> : {c.test}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <HookTool signedIn initialQuota={data.quota} />

      <Surface variant="solid" elevation={0} radius="xl" padding="card" as="section" aria-labelledby="account-title" className="flex flex-col gap-4">
        <h2 id="account-title" className="font-semibold">Mon compte et mes données</h2>
        <div className="flex items-start gap-3">
          <Switch id="marketing" checked={marketing} onCheckedChange={toggleMarketing} />
          <label htmlFor="marketing" className="text-sm">Je souhaite recevoir les conseils et offres de Romain P., de ZED TECH, par e-mail. (Facultatif.)</label>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline"><a href="/api/account/export" download>Exporter mes données (JSON)</a></Button>
          <Button type="button" variant="destructive" onClick={deleteAccount}>Supprimer mon compte et mes données</Button>
          <Button type="button" variant="ghost" onClick={logout}>Me déconnecter</Button>
        </div>
        <p className="text-xs text-[var(--color-grey)]">
          La suppression efface votre compte, vos étapes, vos générations et vos liens d’accès. Vos réponses au questionnaire restent dans l’étude sans aucun lien avec vous (commentaire libre et UTM effacés). Aucun pixel ni traceur sur cette app.
        </p>
      </Surface>
    </div>
  );
}
