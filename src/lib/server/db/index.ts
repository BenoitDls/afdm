import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './schema';
import { DATABASE_URL } from '$app/env/private';

const client = postgres(DATABASE_URL, { onnotice: () => {} });

export const db = drizzle(client, { schema });
export type Database = typeof db;

/** Applique les migrations du dossier « drizzle/ » au démarrage. */
export async function runMigrations() {
	await migrate(db, { migrationsFolder: 'drizzle' });
}
