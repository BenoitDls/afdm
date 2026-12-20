import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { SESSION_COOKIE, validateSession } from '#lib/server/auth.ts';
import { db, runMigrations } from '#lib/server/db/index.ts';
import { startJobs } from '#lib/server/jobs.ts';
import { reapplyRules } from '#lib/server/rules/index.ts';
import { seedDefaultCategories } from '#lib/server/seed.ts';
import { transaction } from '#lib/server/db/schema.ts';
import { isNull } from 'drizzle-orm';

export const init: ServerInit = async () => {
	if (building) return;
	await runMigrations();
	await seedDefaultCategories(db);
	// Opérations antérieures à l'arrivée des tiers : on leur en attribue un.
	const [withoutPayee] = await db
		.select({ id: transaction.id })
		.from(transaction)
		.where(isNull(transaction.payeeId))
		.limit(1);
	if (withoutPayee) await reapplyRules(db);
	await startJobs();
};

/** Chemins accessibles sans être connecté. */
const PUBLIC_PATHS = ['/login', '/auth/', '/manifest.webmanifest', '/sw.js', '/favicon', '/icons/'];

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = token ? await validateSession(token) : null;

	const isPublic = PUBLIC_PATHS.some((path) => event.url.pathname.startsWith(path));
	if (!event.locals.user && !isPublic) {
		redirect(303, `/login?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	return response;
};
