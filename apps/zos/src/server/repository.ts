import { and, count, desc, eq, gt, gte, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from './db/client';
import { IDENTIFYING_STUDY_KEYS } from '@/lib/zos/questions';
import { accounts, generations, pointStates, sessions, steps, studyResponses, tokens } from './db/schema';

export type Account = typeof accounts.$inferSelect;
export type StudyResponse = typeof studyResponses.$inferSelect;
export type NewStudyResponse = typeof studyResponses.$inferInsert;
export type TokenPurpose = 'access' | 'relogin' | 'unsubscribe';
export type Generation = typeof generations.$inferSelect;
export type PointStatus = 'fait' | 'non_applicable';

/** Port de persistance : toute la logique métier passe par cette interface (une implémentation Drizzle, Postgres ou PGlite). */
export interface ZosRepository {
  findResponseBySubmissionId(submissionId: string): Promise<StudyResponse | null>;
  insertResponse(r: NewStudyResponse): Promise<{ inserted: boolean; response: StudyResponse }>;
  upsertAccount(a: { email: string; firstName: string | null; marketingOptIn: boolean; now: Date }): Promise<Account>;
  findAccountByEmail(email: string): Promise<Account | null>;
  findAccountById(id: string): Promise<Account | null>;
  latestResponseFor(accountId: string): Promise<StudyResponse | null>;
  responsesFor(accountId: string): Promise<StudyResponse[]>;
  setMarketingOptIn(accountId: string, value: boolean, now: Date): Promise<void>;
  setEmailOptOut(accountId: string, value: boolean): Promise<void>;
  touchAccount(accountId: string, now: Date): Promise<void>;
  insertToken(t: { accountId: string; tokenHash: string; purpose: TokenPurpose; expiresAt: Date }): Promise<void>;
  /** Consommation atomique : ne réussit qu'une fois, et seulement avant expiration. */
  consumeToken(tokenHash: string, purposes: TokenPurpose[], now: Date): Promise<{ accountId: string } | null>;
  findValidToken(tokenHash: string, purpose: TokenPurpose, now: Date): Promise<{ accountId: string } | null>;
  countTokensSince(accountId: string, purpose: TokenPurpose, since: Date): Promise<number>;
  insertSession(s: { accountId: string; sessionHash: string; expiresAt: Date }): Promise<void>;
  findSession(sessionHash: string, now: Date): Promise<{ id: string; accountId: string; expiresAt: Date } | null>;
  extendSession(id: string, expiresAt: Date): Promise<void>;
  revokeSession(sessionHash: string, now: Date): Promise<void>;
  doneSteps(accountId: string): Promise<Map<number, Date>>;
  setStep(accountId: string, stepKey: number, done: boolean, now: Date): Promise<void>;
  pointStates(accountId: string): Promise<Map<string, { status: PointStatus; at: Date }>>;
  setPointState(accountId: string, constatId: string, status: PointStatus | null, now: Date): Promise<void>;
  countGenerationsSince(subjectKey: string, since: Date): Promise<number>;
  insertGeneration(g: typeof generations.$inferInsert): Promise<void>;
  generationsFor(accountId: string, limit: number): Promise<Generation[]>;
  purgeGenerationsBefore(cutoff: Date): Promise<number>;
  /** RGPD : supprime le compte (cascade étapes, jetons, sessions, générations) et anonymise les réponses à l'étude. */
  deleteAccount(accountId: string, now: Date): Promise<void>;
}

export class DrizzleZosRepository implements ZosRepository {
  constructor(private readonly db: Db) {}

  async findResponseBySubmissionId(submissionId: string) {
    const [r] = await this.db.select().from(studyResponses).where(eq(studyResponses.submissionId, submissionId)).limit(1);
    return r ?? null;
  }

  async insertResponse(r: NewStudyResponse) {
    const [row] = await this.db.insert(studyResponses).values(r).onConflictDoNothing({ target: studyResponses.submissionId }).returning();
    if (row) return { inserted: true, response: row };
    const existing = await this.findResponseBySubmissionId(r.submissionId);
    if (!existing) throw new Error('insertResponse: conflict without existing row');
    return { inserted: false, response: existing };
  }

  async upsertAccount(a: { email: string; firstName: string | null; marketingOptIn: boolean; now: Date }) {
    const [row] = await this.db
      .insert(accounts)
      .values({ email: a.email, firstName: a.firstName, marketingOptIn: a.marketingOptIn, marketingOptInAt: a.marketingOptIn ? a.now : null })
      .onConflictDoUpdate({
        target: accounts.email,
        set: {
          firstName: sql`coalesce(excluded.first_name, ${accounts.firstName})`,
          // Un nouveau formulaire peut donner le consentement ; il ne le retire jamais implicitement.
          marketingOptIn: sql`${accounts.marketingOptIn} or excluded.marketing_opt_in`,
          marketingOptInAt: sql`case when ${accounts.marketingOptIn} then ${accounts.marketingOptInAt} when excluded.marketing_opt_in then excluded.marketing_opt_in_at else null end`,
        },
      })
      .returning();
    if (!row) throw new Error('upsertAccount failed');
    return row;
  }

  async findAccountByEmail(email: string) {
    const [r] = await this.db.select().from(accounts).where(eq(accounts.email, email)).limit(1);
    return r ?? null;
  }

  async findAccountById(id: string) {
    const [r] = await this.db.select().from(accounts).where(eq(accounts.id, id)).limit(1);
    return r ?? null;
  }

  async latestResponseFor(accountId: string) {
    const [r] = await this.db.select().from(studyResponses).where(eq(studyResponses.accountId, accountId)).orderBy(desc(studyResponses.respondedAt)).limit(1);
    return r ?? null;
  }

  responsesFor(accountId: string) {
    return this.db.select().from(studyResponses).where(eq(studyResponses.accountId, accountId)).orderBy(desc(studyResponses.respondedAt));
  }

  async setMarketingOptIn(accountId: string, value: boolean, now: Date) {
    await this.db.update(accounts).set({ marketingOptIn: value, marketingOptInAt: value ? now : null }).where(eq(accounts.id, accountId));
  }

  async setEmailOptOut(accountId: string, value: boolean) {
    await this.db.update(accounts).set({ emailOptOut: value, ...(value ? { marketingOptIn: false, marketingOptInAt: null } : {}) }).where(eq(accounts.id, accountId));
  }

  async touchAccount(accountId: string, now: Date) {
    await this.db.update(accounts).set({ lastSeenAt: now }).where(eq(accounts.id, accountId));
  }

  async insertToken(t: { accountId: string; tokenHash: string; purpose: TokenPurpose; expiresAt: Date }) {
    await this.db.insert(tokens).values(t);
  }

  async consumeToken(tokenHash: string, purposes: TokenPurpose[], now: Date) {
    const rows = await this.db
      .update(tokens)
      .set({ usedAt: now })
      .where(and(eq(tokens.tokenHash, tokenHash), isNull(tokens.usedAt), gt(tokens.expiresAt, now)))
      .returning({ accountId: tokens.accountId, purpose: tokens.purpose });
    const r = rows[0];
    if (!r) return null;
    if (!purposes.includes(r.purpose)) return null;
    return { accountId: r.accountId };
  }

  async findValidToken(tokenHash: string, purpose: TokenPurpose, now: Date) {
    const [r] = await this.db
      .select({ accountId: tokens.accountId })
      .from(tokens)
      .where(and(eq(tokens.tokenHash, tokenHash), eq(tokens.purpose, purpose), gt(tokens.expiresAt, now)))
      .limit(1);
    return r ?? null;
  }

  async countTokensSince(accountId: string, purpose: TokenPurpose, since: Date) {
    const [r] = await this.db.select({ n: count() }).from(tokens).where(and(eq(tokens.accountId, accountId), eq(tokens.purpose, purpose), gte(tokens.createdAt, since)));
    return Number(r?.n ?? 0);
  }

  async insertSession(s: { accountId: string; sessionHash: string; expiresAt: Date }) {
    await this.db.insert(sessions).values(s);
  }

  async findSession(sessionHash: string, now: Date) {
    const [r] = await this.db
      .select({ id: sessions.id, accountId: sessions.accountId, expiresAt: sessions.expiresAt })
      .from(sessions)
      .where(and(eq(sessions.sessionHash, sessionHash), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
      .limit(1);
    return r ?? null;
  }

  async extendSession(id: string, expiresAt: Date) {
    await this.db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
  }

  async revokeSession(sessionHash: string, now: Date) {
    await this.db.update(sessions).set({ revokedAt: now }).where(eq(sessions.sessionHash, sessionHash));
  }

  async doneSteps(accountId: string) {
    const rows = await this.db.select().from(steps).where(eq(steps.accountId, accountId));
    return new Map(rows.map((r) => [r.stepKey, r.doneAt]));
  }

  async setStep(accountId: string, stepKey: number, done: boolean, now: Date) {
    if (done) {
      await this.db.insert(steps).values({ accountId, stepKey, doneAt: now }).onConflictDoNothing();
    } else {
      await this.db.delete(steps).where(and(eq(steps.accountId, accountId), eq(steps.stepKey, stepKey)));
    }
  }

  async pointStates(accountId: string) {
    const rows = await this.db.select().from(pointStates).where(eq(pointStates.accountId, accountId));
    return new Map(rows.map((r) => [r.constatId, { status: r.status, at: r.at }]));
  }

  async setPointState(accountId: string, constatId: string, status: PointStatus | null, now: Date) {
    if (status === null) {
      await this.db.delete(pointStates).where(and(eq(pointStates.accountId, accountId), eq(pointStates.constatId, constatId)));
      return;
    }
    await this.db
      .insert(pointStates)
      .values({ accountId, constatId, status, at: now })
      .onConflictDoUpdate({ target: [pointStates.accountId, pointStates.constatId], set: { status, at: now } });
  }

  async countGenerationsSince(subjectKey: string, since: Date) {
    const [r] = await this.db.select({ n: count() }).from(generations).where(and(eq(generations.subjectKey, subjectKey), gte(generations.createdAt, since)));
    return Number(r?.n ?? 0);
  }

  async insertGeneration(g: typeof generations.$inferInsert) {
    await this.db.insert(generations).values(g);
  }

  generationsFor(accountId: string, limit: number) {
    return this.db.select().from(generations).where(eq(generations.accountId, accountId)).orderBy(desc(generations.createdAt)).limit(limit);
  }

  async purgeGenerationsBefore(cutoff: Date) {
    const rows = await this.db.delete(generations).where(lt(generations.createdAt, cutoff)).returning({ id: generations.id });
    return rows.length;
  }

  async deleteAccount(accountId: string, now: Date) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(studyResponses)
        .set({ accountId: null, anonymizedAt: now, study: sql`(${studyResponses.study} - ${sql.raw(`ARRAY[${IDENTIFYING_STUDY_KEYS.map((k) => `'${k}'`).join(',')}]`)}::text[])`, utm: sql`'{}'::jsonb` })
        .where(eq(studyResponses.accountId, accountId));
      await tx.delete(accounts).where(eq(accounts.id, accountId));
    });
  }
}
