import { redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { DEV_LOGIN } from '$app/env/private';
import { oidcEnabled } from '#lib/server/auth.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('next')));
	return {
		oidc: oidcEnabled(),
		devLogin: dev && DEV_LOGIN,
		next: safeNext(url.searchParams.get('next')),
		error: url.searchParams.get('error')
	};
};
