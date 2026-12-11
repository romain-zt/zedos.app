'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
import { Clock, Download, LogOut, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { NOTHING_TO_FIX } from '@/lib/zos/constats';
import { LEVEL_LABELS, LEVEL_TEXTS, SCORE_EXPLANATION, type Level } from '@/lib/zos/scoring';
import type { DashboardData } from '@/server/service';
import { HookTool } from './HookTool';
import { Disclosure, SectionLabel, StepRow, ToggleSwitch } from './ui/controls';

const LEVEL_STYLE: Record<Level, { dot: string; bar: string }> = {
  solide: { dot: 'bg-[var(--zt-velours)]', bar: 'bg-[var(--zt-velours)]' },
  en_route: { dot: 'bg-[var(--zt-bois-clair)]', bar: 'bg-[var(--zt-velours)]' },
  renforcer: { dot: 'bg-[var(--zt-bois)]', bar: 'bg-[var(--zt-bois)]' },
  non_note: { dot: 'bg-[var(--zt-trait)]', bar: 'bg-[var(--zt-trait)]' },
};

function Section({ n, title, id, children }: { n: number; title: string; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-20 flex-col gap-4" id={`${id}-section`}>
      <SectionLabel n={n} id={id}>{title}</SectionLabel>
      {children}
    </section>
  );
}

export function Dashboard({ initial }: { initial: DashboardData }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [marketing, setMarketing] = useState(initial.account.marketingOptIn);
  const [error, setError] = useState<string | null>(null);
  const [allSteps, setAllSteps] = useState(false);
  const [howOpen, setHowOpen] = useState(false);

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
  // Étapes visibles : faites + la prochaine à faire ; le reste se déplie.
  const nextIndex = data.steps.findIndex((st) => !st.done);
  const visibleCount = allSteps ? data.steps.length : Math.max(nextIndex + 1, 4);
  const hidden = data.steps.length - visibleCount;

  return (
    <div className="flex flex-col gap-11">
      <header className="flex flex-col gap-2">
        <p className="zt-label">Avant-première · Du clic à la commande</p>
        <h1 className="zt-display text-[28px] leading-[1.08]">
          {data.account.firstName ? `${data.account.firstName}, votre boutique étape par étape` : 'Votre boutique, étape par étape'}
        </h1>
      </header>

      <Section n={1} title="Progression" id="progress">
        <div className="flex items-end justify-between gap-4">
          <p className="zt-display text-[40px] leading-none">
            {data.doneCount}<span className="text-[22px] text-[var(--zt-gris)]">/10</span>
          </p>
          <p className="pb-1 text-[14px] text-[var(--zt-gris)]">étapes faites</p>
        </div>
        <div className="flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={data.doneCount} aria-label="Progression du parcours Du clic à la commande">
          {data.steps.map((st) => (
            <span key={st.key} className={`h-2.5 flex-1 rounded-[3px] ${st.done ? 'bg-[var(--zt-velours)]' : 'border border-[var(--zt-trait)] bg-white'}`} />
          ))}
        </div>
        <div className="flex flex-col divide-y divide-[var(--zt-trait)]" id="steps-list">
          {data.steps.slice(0, visibleCount).map((st) => (
            <StepRow key={st.key} index={st.key} label={st.label} checked={st.done} locked={st.locked} onToggle={(v) => toggle(st.key, v)} />
          ))}
        </div>
        {hidden > 0 || allSteps ? (
          <Disclosure open={allSteps} onToggle={() => setAllSteps((v) => !v)} controls="steps-list">
            {allSteps ? 'Réduire la liste' : `Voir les ${hidden} étapes suivantes`}
          </Disclosure>
        ) : null}
        {error ? <p role="alert" className="text-[14px] text-[var(--zt-rouge)]">{error}</p> : null}
      </Section>

      <Section n={2} title="Score par pilier" id="score">
        {s ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              {Object.values(s.pillars).map((p) => {
                const pct = p.max > 0 ? Math.round((p.points / p.max) * 100) : 0;
                const st = LEVEL_STYLE[p.level];
                return (
                  <Surface key={p.pillar} variant="solid" elevation={0} radius="xl" className="flex min-w-0 flex-col gap-2 border-[var(--zt-trait)] bg-white px-3 py-3">
                    <span className="min-h-[34px] text-[12.5px] font-medium leading-tight text-[var(--zt-encre)]">{p.label}</span>
                    <span className="zt-display text-[24px] leading-none">
                      {p.points}<span className="text-[14px] text-[var(--zt-gris)]">/{p.max}</span>
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--zt-etabli)]" aria-hidden>
                      <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="flex items-center gap-1.5 text-[11.5px] leading-tight text-[var(--zt-gris)]">
                      <span aria-hidden className={`h-1.5 w-1.5 flex-none rounded-full ${st.dot}`} />
                      {LEVEL_LABELS[p.level]}
                    </span>
                  </Surface>
                );
              })}
            </div>
            <div className="border-t border-[var(--zt-trait)]">
              <Disclosure open={howOpen} onToggle={() => setHowOpen((v) => !v)} controls="score-how">
                Comment ce score est calculé
              </Disclosure>
              {howOpen ? (
                <div id="score-how" className="flex flex-col gap-3 pb-2 text-[14px] leading-relaxed text-[var(--zt-encre-douce)]">
                  <p>{SCORE_EXPLANATION}</p>
                  <ul className="flex flex-col gap-2">
                    {(['renforcer', 'en_route', 'solide'] as const).map((l) => (
                      <li key={l} className="flex gap-2">
                        <span aria-hidden className={`mt-2 h-2 w-2 flex-none rounded-full ${LEVEL_STYLE[l].dot}`} />
                        <span><strong className="text-[var(--zt-encre)]">{LEVEL_LABELS[l]}.</strong> {LEVEL_TEXTS[l]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-[15px]">Aucune réponse à l’étude n’est rattachée à ce compte.</p>
        )}
      </Section>

      <Section n={3} title="Par où commencer" id="priorities">
        {data.constats.length === 0 ? (
          <p className="text-[15px]">{NOTHING_TO_FIX}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {data.constats.map((c, i) => (
              <li key={c.questionId}>
                <Surface variant="solid" elevation={0} radius="xl" as="article" className="flex flex-col gap-3 border-[var(--zt-trait)] bg-white p-4">
                  <div className="flex gap-3">
                    <span className="font-[family-name:var(--font-mono)] text-[13px] font-semibold text-[var(--zt-bois-texte)]">{String(i + 1).padStart(2, '0')}</span>
                    <p className="text-[15px] leading-snug text-[var(--zt-encre)]">{c.text}</p>
                  </div>
                  <div className="rounded-r-[10px] border-l-[3px] border-[var(--zt-velours)] bg-[var(--zt-etabli)] px-3.5 py-2.5">
                    <p className="zt-label zt-label-velours flex items-center gap-1.5">
                      <Clock aria-hidden size={13} strokeWidth={1.75} />
                      Test · {c.testDuration}
                    </p>
                    <p className="mt-1 text-[14px] leading-snug text-[var(--zt-encre-douce)]">{c.test}</p>
                  </div>
                </Surface>
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section n={4} title="Générateur d’accroches" id="generator">
        <HookTool signedIn compact initialQuota={data.quota} labelledBy="generator" />
      </Section>

      <Section n={5} title="Votre compte" id="account">
        <div className="flex flex-col divide-y divide-[var(--zt-trait)] border-y border-[var(--zt-trait)]">
          <ToggleSwitch id="marketing" checked={marketing} onChange={toggleMarketing}>
            Recevoir les conseils et offres de Romain P. (ZED TECH) par e-mail <span className="text-[var(--zt-gris)]">· facultatif</span>
          </ToggleSwitch>
          <a href="/api/account/export" download className="zt-press flex min-h-[52px] items-center justify-between text-[15px] text-[var(--zt-encre)] no-underline">
            <span className="inline-flex items-center gap-2.5"><Download aria-hidden size={17} strokeWidth={1.75} className="text-[var(--zt-velours)]" />Exporter mes données</span>
            <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--zt-gris)]">JSON</span>
          </a>
          <button type="button" onClick={logout} className="zt-press flex min-h-[52px] items-center gap-2.5 text-left text-[15px] text-[var(--zt-encre)]">
            <LogOut aria-hidden size={17} strokeWidth={1.75} className="text-[var(--zt-velours)]" />
            Me déconnecter
          </button>
          <Button type="button" variant="ghost" onClick={deleteAccount} className="h-auto min-h-[52px] justify-start rounded-none px-0 text-[15px] font-normal text-[var(--zt-rouge)] hover:bg-transparent">
            <Trash2 aria-hidden size={17} strokeWidth={1.75} className="mr-2.5" />
            Supprimer mon compte et mes données
          </Button>
        </div>
        <p className="text-[12.5px] leading-relaxed text-[var(--zt-gris)]">
          La suppression efface votre compte, vos étapes, vos générations et vos liens d’accès. Vos réponses au questionnaire restent dans l’étude sans aucun lien avec vous (commentaire libre et UTM effacés). Aucun pixel ni traceur sur cette app.
        </p>
      </Section>
    </div>
  );
}
