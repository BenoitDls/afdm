import { redirect } from '@sveltejs/kit';
import { AccessDeniedError, completeOidcLogin, createSession } from '#lib/server/auth.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const next = safeNext(cookies.get('afdm_next'));
	cookies.delete('afdm_next', { path: '/auth' });
	let userId: string;
	try {
		userId = (await completeOidcLogin(url, cookies)).id;
	} catch (error) {
		console.warn('[auth] échec de connexion OIDC :', (error as Error).message);
		const message =
			error instanceof AccessDeniedError ? error.message : 'La connexion a échoué, réessayez.';
		redirect(303, `/login?error=${encodeURIComponent(message)}`);
	}
	await createSession(userId, cookies);
	redirect(303, next);
};
