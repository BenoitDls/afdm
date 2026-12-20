import { error, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { DEV_LOGIN } from '$app/env/private';
import { createSession, upsertUser } from '#lib/server/auth.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { RequestHandler } from './$types';
import { formText } from '#lib/server/form.ts';

/** Connexion sans OIDC, disponible uniquement avec le serveur de développement et DEV_LOGIN=true. */
export const POST: RequestHandler = async ({ request, cookies }) => {
	if (!dev || !DEV_LOGIN) error(404, 'Introuvable');
	const form = await request.formData();
	const name = formText(form, 'name').trim();
	if (!name) error(400, 'Nom requis');
	const user = await upsertUser({ subject: `dev:${name.toLowerCase()}`, name });
	await createSession(user.id, cookies);
	redirect(303, safeNext(formText(form, 'next')));
};
