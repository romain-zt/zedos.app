import { pickConstats, type Constat } from '@/lib/zos/constats';
import { generateToken, hashToken, hmacBase64url, isWellFormedToken, verifyTallySignature } from '@/lib/zos/crypto';
import { demoHook, HOOK_INPUT_MAX, HOOK_INPUT_MIN, type HookResult, type HookStyle } from '@/lib/zos/hooks';
import { scrubPii } from '@/lib/zos/pii';
import type { ScoredAnswers } from '@/lib/zos/questions';
import { computeScore, hasTallyMismatch, type Score } from '@/lib/zos/scoring';
import { buildProgress, validateStepToggle, type StepState } from '@/lib/zos/steps';
import { parseTallySubmission } from '@/lib/zos/tally';
import { DAY_MS, MINUTE_MS, startOfParisDay } from '@/lib/zos/time';
import type { Config } from './config';
import { accessEmail } from './emails';
import type { HookModel } from './llm';
import type { Mailer } from './mailer';
import type { Account, StudyResponse, ZosRepository } from './repository';

export interface Deps {
  repo: ZosRepository;
  mailer: Mailer;
  model: HookModel;
  config: Config;
  now?: () => Date;
}

export type WebhookResult =
  | { status: 401; body: { error: 'invalid_signature' } }
  | { status: 400; body: { error: string } }
  | { status: 200; body: { ok: true; duplicate: boolean; emailed: boolean } };

export interface DashboardData {
  account: { firstName: string | null; email: string; marketingOptIn: boolean };
  score: Score | null;
  constats: Constat[];
  steps: StepState[];
  doneCount: number;
  quota: { used: number; limit: number };
  aiConfigured: boolean;
  respondedAt: string | null;
}

const RELOGIN_MAX_PER_HOUR = 3;

export class ZosService {
  private readonly now: () => Date;
  constructor(private readonly d: Deps) {
    this.now = d.now ?? (() => new Date());
  }

  private get cfg() {
    return this.d.config;
  }

  private url(path: string) {
    return `${this.cfg.APP_URL.replace(/\/+$/, '')}${path}`;
  }

  private async issueToken(accountId: string, purpose: 'access' | 'relogin' | 'unsubscribe', ttlMs: number) {
    const token = generateToken();
    await this.d.repo.insertToken({ accountId, tokenHash: hashToken(token), purpose, expiresAt: new Date(this.now().getTime() + ttlMs) });
    return token;
  }

  /** Le jeton voyage dans le fragment (#token=…) : jamais envoyé au serveur par un simple GET de scanner. */
  private accessUrl(token: string) {
    return this.url(`/acces#token=${token}`);
  }

  private async unsubscribeUrl(accountId: string) {
    const token = await this.issueToken(accountId, 'unsubscribe', 365 * DAY_MS);
    return this.url(`/desinscription?t=${token}`);
  }

  private async sendAccessEmail(account: Account, response: StudyResponse | null, kind: 'report' | 'relogin') {
    const ttl = kind === 'report' ? this.cfg.ZOS_ACCESS_LINK_TTL_DAYS * DAY_MS : this.cfg.ZOS_RELOGIN_LINK_TTL_MINUTES * MINUTE_MS;
    const token = await this.issueToken(account.id, kind === 'report' ? 'access' : 'relogin', ttl);
    const answers = (response?.scored ?? {}) as ScoredAnswers;
    const score = computeScore(answers);
    await this.d.mailer.send(
      accessEmail({
        email: account.email,
        firstName: account.firstName,
        scores: { p1: score.pillars.p1, p2: score.pillars.p2, p3: score.pillars.p3 },
        constats: pickConstats(answers),
        accessUrl: this.accessUrl(token),
        unsubscribeUrl: await this.unsubscribeUrl(account.id),
        ttlDays: this.cfg.ZOS_ACCESS_LINK_TTL_DAYS,
        ttlMinutes: this.cfg.ZOS_RELOGIN_LINK_TTL_MINUTES,
        kind,
      }),
    );
  }

  /** POST /api/webhooks/tally : signature HMAC, idempotence sur submissionId, recalcul serveur du score. */
  async handleTallyWebhook(rawBody: string, signature: string | null): Promise<WebhookResult> {
    if (!this.cfg.TALLY_SIGNING_SECRET || !verifyTallySignature(rawBody, signature, this.cfg.TALLY_SIGNING_SECRET)) {
      return { status: 401, body: { error: 'invalid_signature' } };
    }
    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      return { status: 400, body: { error: 'invalid_json' } };
    }
    const parsed = parseTallySubmission(json);
    if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
    const s = parsed.value;

    if (await this.d.repo.findResponseBySubmissionId(s.submissionId)) {
      return { status: 200, body: { ok: true, duplicate: true, emailed: false } };
    }
    const now = this.now();
    const score = computeScore(s.scored);
    const account = s.email ? await this.d.repo.upsertAccount({ email: s.email, firstName: s.firstName, marketingOptIn: s.marketingOptIn, now }) : null;
    const { inserted, response } = await this.d.repo.insertResponse({
      submissionId: s.submissionId,
      formId: s.formId,
      accountId: account?.id ?? null,
      respondedAt: s.respondedAt,
      scored: s.scored,
      study: s.study,
      p1: score.pillars.p1.points, p1Max: score.pillars.p1.max,
      p2: score.pillars.p2.points, p2Max: score.pillars.p2.max,
      p3: score.pillars.p3.points, p3Max: score.pillars.p3.max,
      total: score.total, totalMax: score.totalMax,
      tallyScoreMismatch: hasTallyMismatch(score, s.calculated),
      priorities: pickConstats(s.scored).map((c) => c.questionId),
      utm: s.hidden,
    });
    if (!inserted) return { status: 200, body: { ok: true, duplicate: true, emailed: false } };
    if (!account) return { status: 200, body: { ok: true, duplicate: false, emailed: false } };
    await this.sendAccessEmail(account, response, 'report');
    return { status: 200, body: { ok: true, duplicate: false, emailed: true } };
  }

  /** POST /api/auth/consume : jeton à usage unique => nouvelle session (le cookie est posé par la route). */
  async consumeMagicLink(token: unknown): Promise<{ sessionToken: string; expiresAt: Date } | null> {
    if (!isWellFormedToken(token)) return null;
    const now = this.now();
    const hit = await this.d.repo.consumeToken(hashToken(token), ['access', 'relogin'], now);
    if (!hit) return null;
    const sessionToken = generateToken();
    const expiresAt = new Date(now.getTime() + this.cfg.ZOS_SESSION_TTL_DAYS * DAY_MS);
    await this.d.repo.insertSession({ accountId: hit.accountId, sessionHash: hashToken(sessionToken), expiresAt });
    await this.d.repo.touchAccount(hit.accountId, now);
    return { sessionToken, expiresAt };
  }

  /** Session glissante : prolongée au plus une fois par jour. */
  async authenticate(sessionToken: string | null): Promise<Account | null> {
    if (!sessionToken) return null;
    const now = this.now();
    const s = await this.d.repo.findSession(hashToken(sessionToken), now);
    if (!s) return null;
    const target = now.getTime() + this.cfg.ZOS_SESSION_TTL_DAYS * DAY_MS;
    if (target - s.expiresAt.getTime() > DAY_MS) await this.d.repo.extendSession(s.id, new Date(target));
    return this.d.repo.findAccountById(s.accountId);
  }

  async logout(sessionToken: string | null) {
    if (sessionToken) await this.d.repo.revokeSession(hashToken(sessionToken), this.now());
  }

  /** POST /api/auth/request-link : réponse identique que l'e-mail existe ou non (pas d'énumération). */
  async requestLink(emailRaw: unknown): Promise<void> {
    if (typeof emailRaw !== 'string') return;
    const email = emailRaw.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return;
    const account = await this.d.repo.findAccountByEmail(email);
    if (!account) return;
    const since = new Date(this.now().getTime() - 60 * MINUTE_MS);
    if ((await this.d.repo.countTokensSince(account.id, 'relogin', since)) >= RELOGIN_MAX_PER_HOUR) return;
    await this.sendAccessEmail(account, null, 'relogin');
  }

  private async quotaFor(subjectKey: string, limit: number) {
    const used = await this.d.repo.countGenerationsSince(subjectKey, startOfParisDay(this.now()));
    return { used, limit };
  }

  async dashboard(account: Account): Promise<DashboardData> {
    const response = await this.d.repo.latestResponseFor(account.id);
    const answers = (response?.scored ?? null) as ScoredAnswers | null;
    const progress = buildProgress(await this.d.repo.doneSteps(account.id), response?.respondedAt ?? account.createdAt);
    return {
      account: { firstName: account.firstName, email: account.email, marketingOptIn: account.marketingOptIn },
      score: answers ? computeScore(answers) : null,
      constats: answers ? pickConstats(answers) : [],
      steps: progress.steps,
      doneCount: progress.doneCount,
      quota: await this.quotaFor(`account:${account.id}`, this.cfg.ZOS_DAILY_QUOTA),
      aiConfigured: this.d.model.configured,
      respondedAt: response?.respondedAt.toISOString() ?? null,
    };
  }

  async toggleStep(account: Account, stepKey: number, done: boolean) {
    const err = validateStepToggle(stepKey);
    if (err) return { ok: false as const, error: err };
    await this.d.repo.setStep(account.id, stepKey, done, this.now());
    return { ok: true as const };
  }

  async setMarketing(account: Account, value: boolean) {
    await this.d.repo.setMarketingOptIn(account.id, value, this.now());
  }

  /** Sujet du quota pour un visiteur sans compte : HMAC de l'IP (l'IP elle-même n'est jamais stockée). */
  trialSubject(ip: string) {
    return `ip:${hmacBase64url(this.cfg.ZOS_SESSION_SECRET, `trial:${ip}`)}`;
  }

  /** POST /api/tools/hooks : PII retirées, quota en base, mode démo si aucun LLM configuré ou s'il échoue. */
  async generateHook(input: { text: unknown; style: unknown; account: Account | null; ip: string }): Promise<
    | { ok: true; result: HookResult; quota: { used: number; limit: number }; redactions: number }
    | { ok: false; status: 400 | 429; error: string; quota?: { used: number; limit: number } }
  > {
    const style = input.style;
    if (style !== 'emotion' && style !== 'direct' && style !== 'recit') return { ok: false, status: 400, error: 'invalid_style' };
    if (typeof input.text !== 'string') return { ok: false, status: 400, error: 'invalid_input' };
    const raw = input.text.trim();
    if (raw.length < HOOK_INPUT_MIN || raw.length > HOOK_INPUT_MAX) return { ok: false, status: 400, error: 'invalid_length' };

    const subjectKey = input.account ? `account:${input.account.id}` : this.trialSubject(input.ip);
    const limit = input.account ? this.cfg.ZOS_DAILY_QUOTA : this.cfg.ZOS_TRIAL_DAILY_QUOTA;
    const quota = await this.quotaFor(subjectKey, limit);
    if (quota.used >= limit) return { ok: false, status: 429, error: 'quota_exceeded', quota };

    const { text, redactions } = scrubPii(raw);
    let result: HookResult = demoHook(text, style as HookStyle);
    if (this.d.model.configured) {
      try {
        const out = await this.d.model.generate(text, style as HookStyle);
        if (out) result = { ...out, mode: 'ai' };
      } catch (e) {
        console.warn('[zos:hooks] LLM unavailable, demo fallback:', e instanceof Error ? e.message : 'unknown');
      }
    }
    const now = this.now();
    await this.d.repo.insertGeneration({
      subjectKey,
      accountId: input.account?.id ?? null,
      style,
      mode: result.mode,
      // Texte conservé uniquement pour les comptes (export RGPD), jamais pour l'essai anonyme.
      input: input.account ? text : null,
      accroche: input.account ? result.accroche : null,
      chapeau: input.account ? result.chapeau : null,
      createdAt: now,
    });
    await this.d.repo.purgeGenerationsBefore(new Date(now.getTime() - this.cfg.ZOS_RETENTION_DAYS * DAY_MS));
    return { ok: true, result, quota: { used: quota.used + 1, limit }, redactions };
  }

  async exportAccount(account: Account) {
    const [responses, steps, gens] = await Promise.all([
      this.d.repo.responsesFor(account.id),
      this.d.repo.doneSteps(account.id),
      this.d.repo.generationsFor(account.id, 1000),
    ]);
    return {
      exportedAt: this.now().toISOString(),
      account: { email: account.email, firstName: account.firstName, marketingOptIn: account.marketingOptIn, marketingOptInAt: account.marketingOptInAt, emailOptOut: account.emailOptOut, createdAt: account.createdAt, lastSeenAt: account.lastSeenAt },
      studyResponses: responses.map((r) => ({ submissionId: r.submissionId, respondedAt: r.respondedAt, answers: r.scored, study: r.study, score: { p1: [r.p1, r.p1Max], p2: [r.p2, r.p2Max], p3: [r.p3, r.p3Max], total: [r.total, r.totalMax] }, priorities: r.priorities, utm: r.utm })),
      steps: [...steps.entries()].map(([key, doneAt]) => ({ key, doneAt })),
      generations: gens.map((g) => ({ createdAt: g.createdAt, style: g.style, mode: g.mode, input: g.input, accroche: g.accroche, chapeau: g.chapeau })),
    };
  }

  async deleteAccount(account: Account) {
    await this.d.repo.deleteAccount(account.id, this.now());
  }

  /** Lien d'e-mail (1 clic) : `unsubscribe` coupe tous les e-mails, `delete` supprime le compte. */
  async emailAction(token: unknown, action: 'unsubscribe' | 'delete'): Promise<boolean> {
    if (!isWellFormedToken(token)) return false;
    const hit = await this.d.repo.findValidToken(hashToken(token), 'unsubscribe', this.now());
    if (!hit) return false;
    if (action === 'delete') await this.d.repo.deleteAccount(hit.accountId, this.now());
    else await this.d.repo.setEmailOptOut(hit.accountId, true);
    return true;
  }
}
