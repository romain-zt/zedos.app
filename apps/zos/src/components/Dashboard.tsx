'use client';

import { Button, Surface } from '@zedtech/zedkit-ui';
import { CalendarDays, Check, CircleSlash, Clock, Compass, Download, LogOut, MailX, RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { NOTHING_TO_FIX, SMALL_SHOP_NOTE, type Constat } from '@/lib/zos/constats';
import { LEVEL_LABELS, LEVEL_TEXTS, SCORE_EXPLANATION, type Level } from '@/lib/zos/scoring';
import type { DashboardData } from '@/server/service';
import { HookTool } from './HookTool';
import { SeuilCalculator } from './SeuilCalculator';
import { Disclosure, SectionLabel, StepRow, ToggleSwitch } from './ui/controls';

const LEVEL_STYLE: Record<Level, { dot: string; bar: string }> = {
  solide: { dot: 'bg-[var(--zt-velours)]', bar: 'bg-[var(--zt-velours)]' },
  en_route: { dot: 'bg-[var(--zt-bois-clair)]', bar: 'bg-[var(--zt-velours)]' },
  renforcer: { dot: 'bg-[var(--zt-bois)]', bar: 'bg-[var(--zt-bois)]' },
  non_note: { dot: 'bg-[var(--zt-trait)]', bar: 'bg-[var(--zt-trait)]' },
};

const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });

function TestBox({ c }: { c: Constat }) {
  return (
    <div className="rounded-r-[10px] border-l-[3px] border-[var(--zt-velours)] bg-[var(--zt-etabli)] px-3.5 py-2.5">
      <p className="zt-label zt-label-velours flex items-center gap-1.5">
        <Clock aria-hidden size={13} strokeWidth={1.75} />
        Test · {c.testDuration}
      </p>
      <p className="mt-1 text-[14px] leading-snug text-[var(--zt-encre-douce)]">{c.test}</p>
    </div>
  );
}

function PointActions({ c, status, onSet }: { c: Constat; status: 'fait' | 'non_applicable' | undefined; onSet: (id: string, s: 'fait' | 'non_applicable' | null) => void }) {
  if (status) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="flex items-center gap-2 text-[14px] font-medium text-[var(--zt-velours)]">
          {status === 'fait' ? <Check aria-hidden size={17} strokeWidth={1.75} /> : <CircleSlash aria-hidden size={17} strokeWidth={1.75} />}
          {status === 'fait' ? 'Fait. Noté pour l’étude.' : 'Noté : ce point ne s’applique pas à votre boutique.'}
        </p>
        <button type="button" onClick={() => onSet(c.id, null)} className="zt-press inline-flex min-h-[40px] flex-none items-center gap-1.5 rounded-full px-2 text-[13px] text-[var(--zt-gris)] hover:text-[var(--zt-encre)]">
          <RotateCcw aria-hidden size={14} strokeWidth={1.75} />
          Annuler
        </button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" onClick={() => onSet(c.id, 'fait')} className="zt-cta zt-press">
        <Check aria-hidden size={18} strokeWidth={1.75} />
        C’est fait
      </Button>
      <button type="button" onClick={() => onSet(c.id, 'non_applicable')} className="zt-press inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[14px] border border-[var(--zt-trait)] bg-white px-3 text-[14px] font-medium text-[var(--zt-encre)] hover:border-[var(--zt-gris)]">
        <CircleSlash aria-hidden size={16} strokeWidth={1.75} />
        Ça ne s’applique pas
      </button>
    </div>
  );
}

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

  async function setPoint(constatId: string, status: 'fait' | 'non_applicable' | null) {
    setError(null);
    const res = await fetch('/api/dashboard/points', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ constatId, status }) });
    if (res.ok) setData((await res.json()) as DashboardData);
    else setError('Votre réponse n’a pas pu être enregistrée.');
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
  const [first, ...others] = data.constats;
  const firstStatus = first ? data.pointStates[first.id] : undefined;

  return (
    <div className="flex flex-col gap-11">
      <section aria-labelledby="point-one" className="flex flex-col gap-4">
        <header className="flex flex-col gap-2">
          <p className="zt-label">Avant-première · Du clic à la commande</p>
          <h1 id="point-one" className="zt-display text-[28px] leading-[1.08]">
            {data.account.firstName ? `${data.account.firstName}, par où commencer.` : 'Par où commencer.'}
          </h1>
        </header>
        {first ? (
          <Surface variant="solid" elevation={1} radius="2xl" as="article" aria-label="Point n° 1" className="flex flex-col gap-4 border-[var(--zt-trait)] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="zt-label zt-label-velours">Point n° 1{first.kind === 'croise' ? ' · vos réponses croisées' : ''}</p>
              {first.fiche ? <span className="font-[family-name:var(--font-mono)] text-[11.5px] text-[var(--zt-gris)]">Fiche {first.fiche}</span> : null}
            </div>
            <p className="text-[16px] leading-snug text-[var(--zt-encre)]">{first.text}</p>
            <TestBox c={first} />
            <PointActions c={first} status={firstStatus} onSet={setPoint} />
          </Surface>
        ) : (
          <p className="text-[15px]">{s ? NOTHING_TO_FIX : 'Aucune réponse à l’étude n’est rattachée à ce compte.'}</p>
        )}
        <div className="flex flex-col gap-2">
          <div className="flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={data.doneCount} aria-label="Progression du parcours Du clic à la commande">
            {data.steps.map((st) => (
              <span key={st.key} className={`h-2 flex-1 rounded-[3px] ${st.done ? 'bg-[var(--zt-velours)]' : 'border border-[var(--zt-trait)] bg-white'}`} />
            ))}
          </div>
          <p className="text-[13.5px] text-[var(--zt-gris)]">
            {data.doneCount} étapes sur 10 faites.{first && firstStatus !== 'fait' && !data.steps[3]?.done ? ' Celle-ci fait la 4e.' : ''}
          </p>
        </div>
        {data.porte ? (
          <p className="flex items-start gap-2.5 border-t border-[var(--zt-trait)] pt-3 text-[14px] leading-snug text-[var(--zt-encre-douce)]">
            <Compass aria-hidden size={17} strokeWidth={1.75} className="mt-px flex-none text-[var(--zt-bois)]" />
            <span><span className="font-medium text-[var(--zt-encre)]">Votre porte · </span>{data.porte}</span>
          </p>
        ) : null}
        {data.priorityNote ? <p className="text-[13.5px] leading-snug text-[var(--zt-gris)]">{data.priorityNote}</p> : null}
        {error ? <p role="alert" className="text-[14px] text-[var(--zt-rouge)]">{error}</p> : null}
      </section>

      <Section n={2} title="Votre score, étape par étape" id="score">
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
            <div className="border-t border-[var(--zt-trait)]">
              <Disclosure open={allSteps} onToggle={() => setAllSteps((v) => !v)} controls="steps-list">
                {allSteps ? 'Réduire les 10 étapes' : `Voir les 10 étapes (${data.doneCount} faites)`}
              </Disclosure>
              {allSteps ? (
                <div className="flex flex-col divide-y divide-[var(--zt-trait)]" id="steps-list">
                  {data.steps.slice(0, visibleCount).map((st) => (
                    <StepRow key={st.key} index={st.key} label={st.label} checked={st.done} locked={st.locked} onToggle={(v) => toggle(st.key, v)} />
                  ))}
                </div>
              ) : null}
              {allSteps && hidden > 0 ? <p className="text-[13px] text-[var(--zt-gris)]">{hidden} étapes suivantes masquées.</p> : null}
            </div>
          </>
        ) : (
          <p className="text-[15px]">Aucune réponse à l’étude n’est rattachée à ce compte.</p>
        )}
      </Section>

      {others.length > 0 ? (
        <Section n={3} title="Vos points 2 et 3" id="priorities">
          <ol className="flex flex-col gap-3">
            {others.map((c, i) => (
              <li key={c.id}>
                <Surface variant="solid" elevation={0} radius="xl" as="article" className="flex flex-col gap-3 border-[var(--zt-trait)] bg-white p-4">
                  <div className="flex gap-3">
                    <span className="font-[family-name:var(--font-mono)] text-[13px] font-semibold text-[var(--zt-bois-texte)]">{String(i + 2).padStart(2, '0')}</span>
                    <p className="text-[15px] leading-snug text-[var(--zt-encre)]">{c.text}</p>
                  </div>
                  <TestBox c={c} />
                  <PointActions c={c} status={data.pointStates[c.id]} onSet={setPoint} />
                </Surface>
              </li>
            ))}
          </ol>
          {data.smallShop ? <p className="text-[13px] leading-snug text-[var(--zt-gris)]">{SMALL_SHOP_NOTE}</p> : null}
        </Section>
      ) : null}

      {data.fiches.items.length > 0 ? (
        <Section n={4} title="Vos fiches, une tous les 2 jours" id="fiches">
          <ol className="flex flex-col divide-y divide-[var(--zt-trait)] border-y border-[var(--zt-trait)]">
            {data.fiches.items.map((f) => (
              <li key={f.day} className="flex min-h-[56px] items-center gap-3 py-2.5">
                <span className="w-12 flex-none font-[family-name:var(--font-mono)] text-[12px] text-[var(--zt-bois-texte)]">{f.day === 0 ? 'J0' : `J+${f.day}`}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] leading-snug text-[var(--zt-encre)]">Fiche {f.fiche} · {f.title}</span>
                  <span className="flex items-center gap-1.5 text-[12.5px] text-[var(--zt-gris)]">
                    <CalendarDays aria-hidden size={13} strokeWidth={1.75} />
                    {dateFr(f.at)}{f.constatId ? ` · pour votre point n° ${data.constats.findIndex((c) => c.id === f.constatId) + 1}` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <p className="flex items-start gap-2 text-[12.5px] leading-snug text-[var(--zt-gris)]">
            <MailX aria-hidden size={14} strokeWidth={1.75} className="mt-px flex-none" />
            {data.fiches.optedOut
              ? 'Vous avez coupé les e-mails : aucune fiche ne partira.'
              : data.fiches.emailsEnabled
                ? 'Un clic dans chaque e-mail pour arrêter. Bloqué sur une étape ? Répondez avec une capture d’écran : je regarde moi-même.'
                : 'Avant-première : les envois sont coupés, rien ne part. Le calendrier montre ce que vous recevrez.'}
          </p>
        </Section>
      ) : null}

      <Section n={5} title="Votre seuil" id="seuil">
        <SeuilCalculator />
      </Section>

      <Section n={6} title="Votre prochaine accroche" id="generator">
        <HookTool signedIn compact initialQuota={data.quota} labelledBy="generator" />
      </Section>

      <Section n={7} title="Votre compte" id="account">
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
