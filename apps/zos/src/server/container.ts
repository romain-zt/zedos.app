import { loadConfig } from './config';
import { createDb } from './db/client';
import { OpenAiCompatibleModel, unconfiguredModel } from './llm';
import { createMailer } from './mailer';
import { DrizzleZosRepository } from './repository';
import { ZosService } from './service';

/**
 * Singleton partagé via globalThis : Next charge les routes et les pages dans des graphes de modules distincts ;
 * PGlite n'accepte qu'une instance par dossier, donc une seule instance par processus.
 */
const g = globalThis as typeof globalThis & { __zosService?: Promise<ZosService> | null };

async function build(): Promise<ZosService> {
  const config = loadConfig();
  const { db } = await createDb({ databaseUrl: config.DATABASE_URL, pgliteDir: config.ZOS_PGLITE_DIR });
  const model = config.LLM_BASE_URL
    ? new OpenAiCompatibleModel({ baseUrl: config.LLM_BASE_URL, apiKey: config.LLM_API_KEY, model: config.LLM_MODEL, timeoutMs: config.LLM_TIMEOUT_MS })
    : unconfiguredModel;
  return new ZosService({ repo: new DrizzleZosRepository(db), mailer: createMailer(config), model, config });
}

export function getService(): Promise<ZosService> {
  g.__zosService ??= build().catch((e: unknown) => {
    g.__zosService = null;
    throw e;
  });
  return g.__zosService;
}

/** Tests d'intégration des routes : injecte un service construit sur PGlite en mémoire. */
export function setServiceForTests(s: ZosService | null) {
  g.__zosService = s ? Promise.resolve(s) : null;
}
