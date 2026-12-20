import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, invalidateSession } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) await invalidateSession(token, cookies);
	redirect(303, '/login');
};
