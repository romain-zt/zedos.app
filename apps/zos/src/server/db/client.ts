import path from 'node:path';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { schema } from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS_FOLDER = path.resolve(/* turbopackIgnore: true */ process.cwd(), 'drizzle');

/** Postgres (Neon…) si DATABASE_URL est défini ; sinon PGlite (Postgres embarqué) en local et en test. */
export async function createDb(opts: { databaseUrl?: string | undefined; pgliteDir?: string; migrationsFolder?: string }): Promise<{ db: Db; close: () => Promise<void> }> {
  const migrationsFolder = opts.migrationsFolder ?? MIGRATIONS_FOLDER;
  if (opts.databaseUrl) {
    const { default: postgres } = await import('postgres');
    const { drizzle } = await import('drizzle-orm/postgres-js');
    const client = postgres(opts.databaseUrl, { max: 5, prepare: false });
    const db = drizzle(client, { schema }) as unknown as Db;
    return { db, close: () => client.end() };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const dir = opts.pgliteDir ?? 'memory://';
  const client = new PGlite(dir === 'memory://' ? undefined : path.resolve(/* turbopackIgnore: true */ process.cwd(), dir));
  const pdb = drizzle(client, { schema });
  await migrate(pdb, { migrationsFolder });
  return { db: pdb as unknown as Db, close: () => client.close() };
}
