import { z } from 'zod';

const intFrom = (def: number) => z.coerce.number().int().positive().default(def);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3100'),
  DATABASE_URL: z.string().optional(),
  ZOS_PGLITE_DIR: z.string().default('.data/pglite'),
  TALLY_SIGNING_SECRET: z.string().default(''),
  ZOS_SESSION_SECRET: z.string().default(''),
  MAILER_PROVIDER: z.enum(['console', 'brevo', 'resend']).default('console'),
  BREVO_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM_EMAIL: z.string().default('romain@zedtech.fr'),
  MAIL_FROM_NAME: z.string().default('Romain — ZED TECH'),
  LLM_BASE_URL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('local'),
  LLM_TIMEOUT_MS: intFrom(90_000),
  ZOS_DAILY_QUOTA: intFrom(10),
  ZOS_TRIAL_DAILY_QUOTA: intFrom(3),
  ZOS_RETENTION_DAYS: intFrom(90),
  ZOS_ACCESS_LINK_TTL_DAYS: intFrom(7),
  ZOS_RELOGIN_LINK_TTL_MINUTES: intFrom(30),
  ZOS_SESSION_TTL_DAYS: intFrom(30),
  /** Séquence des 4 fiches espacées : coupée par défaut (avant-première). Rien ne part tant que ce n'est pas « on ». */
  ZOS_SEQUENCE_EMAILS: z.enum(['on', 'off']).default('off'),
});

export type Config = z.infer<typeof schema>;

const DEV_SESSION_SECRET = 'dev-only-session-secret-change-me-0123456789';

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const blankToUndefined = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v]));
  const cfg = schema.parse(blankToUndefined);
  if (!cfg.ZOS_SESSION_SECRET) {
    if (cfg.NODE_ENV === 'production') throw new Error('ZOS_SESSION_SECRET is required in production (32+ chars).');
    cfg.ZOS_SESSION_SECRET = DEV_SESSION_SECRET;
  }
  if (cfg.ZOS_SESSION_SECRET.length < 32) throw new Error('ZOS_SESSION_SECRET must be at least 32 characters.');
  return cfg;
}
