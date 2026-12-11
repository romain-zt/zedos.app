/** Applique les migrations Drizzle sur DATABASE_URL (Postgres/Neon). En local sans DATABASE_URL, PGlite migre au démarrage. */
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set; nothing to migrate (PGlite migrates automatically in dev).');
  process.exit(1);
}
const client = postgres(url, { max: 1 });
await migrate(drizzle(client), { migrationsFolder: './drizzle' });
await client.end();
console.info('ZOS migrations applied.');
