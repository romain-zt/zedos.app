import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const accounts = pgTable('zos_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull(),
  firstName: text('first_name'),
  marketingOptIn: boolean('marketing_opt_in').notNull().default(false),
  marketingOptInAt: ts('marketing_opt_in_at'),
  emailOptOut: boolean('email_opt_out').notNull().default(false),
  createdAt: ts('created_at').notNull().defaultNow(),
  lastSeenAt: ts('last_seen_at'),
}, (t) => [uniqueIndex('zos_accounts_email_uq').on(t.email)]);

export const studyResponses = pgTable('zos_study_responses', {
  id: uuid('id').primaryKey().defaultRandom(),
  submissionId: text('submission_id').notNull(),
  formId: text('form_id').notNull(),
  accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'set null' }),
  respondedAt: ts('responded_at').notNull(),
  scored: jsonb('scored').notNull(),
  study: jsonb('study').notNull(),
  p1: integer('p1').notNull(), p1Max: integer('p1_max').notNull(),
  p2: integer('p2').notNull(), p2Max: integer('p2_max').notNull(),
  p3: integer('p3').notNull(), p3Max: integer('p3_max').notNull(),
  total: integer('total').notNull(), totalMax: integer('total_max').notNull(),
  tallyScoreMismatch: boolean('tally_score_mismatch').notNull().default(false),
  priorities: jsonb('priorities').notNull(),
  utm: jsonb('utm').notNull(),
  anonymizedAt: ts('anonymized_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('zos_study_responses_submission_uq').on(t.submissionId), index('zos_study_responses_account_idx').on(t.accountId)]);

export const steps = pgTable('zos_steps', {
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  stepKey: integer('step_key').notNull(),
  doneAt: ts('done_at').notNull(),
}, (t) => [uniqueIndex('zos_steps_account_step_uq').on(t.accountId, t.stepKey)]);

export const tokens = pgTable('zos_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  purpose: text('purpose', { enum: ['access', 'relogin', 'unsubscribe'] }).notNull(),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('zos_tokens_hash_uq').on(t.tokenHash), index('zos_tokens_account_idx').on(t.accountId, t.purpose, t.createdAt)]);

export const sessions = pgTable('zos_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  sessionHash: text('session_hash').notNull(),
  expiresAt: ts('expires_at').notNull(),
  revokedAt: ts('revoked_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('zos_sessions_hash_uq').on(t.sessionHash)]);

/** Retour sur un point du tableau de bord : « C'est fait » ou « Ça ne s'applique pas » (deux données de l'étude). */
export const pointStates = pgTable('zos_point_states', {
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  constatId: text('constat_id').notNull(),
  status: text('status', { enum: ['fait', 'non_applicable'] }).notNull(),
  at: ts('at').notNull(),
}, (t) => [uniqueIndex('zos_point_states_account_constat_uq').on(t.accountId, t.constatId)]);

/** Une ligne par génération. Le texte n'est conservé que pour les comptes (purgé après ZOS_RETENTION_DAYS). */
export const generations = pgTable('zos_generations', {
  id: uuid('id').primaryKey().defaultRandom(),
  subjectKey: text('subject_key').notNull(),
  accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
  style: text('style').notNull(),
  mode: text('mode').notNull(),
  input: text('input'),
  accroche: text('accroche'),
  chapeau: text('chapeau'),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [index('zos_generations_subject_idx').on(t.subjectKey, t.createdAt)]);

export const schema = { accounts, studyResponses, steps, tokens, sessions, generations, pointStates };
