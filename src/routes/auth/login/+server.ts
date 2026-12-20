import { redirect } from '@sveltejs/kit';
import { beginOidcLogin } from '#lib/server/auth.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	cookies.set('afdm_next', safeNext(url.searchParams.get('next')), {
		path: '/auth',
		httpOnly: true,
		sameSite: 'lax',
		secure: true,
		maxAge: 600
	});
	const authorizationUrl = await beginOidcLogin(`${url.origin}/auth/callback`, cookies);
	// Redirection vers le fournisseur OIDC (URL issue de sa configuration de découverte).
	redirect(303, authorizationUrl, { external: true });
};
