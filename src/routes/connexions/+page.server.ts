import { fail, redirect } from '@sveltejs/kit';
import { randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { BANK_PROVIDER } from '$app/env/private';
import { getProvider } from '#lib/server/bank/index.ts';
import { db } from '#lib/server/db/index.ts';
import { bankConnection } from '#lib/server/db/schema.ts';
import { syncConnection } from '#lib/server/sync/sync.ts';
import type { Actions, PageServerLoad } from './$types';
import { formText, isUuid } from '#lib/server/form.ts';

export const load: PageServerLoad = async ({ locals }) => ({
	providerLabel: getProvider(BANK_PROVIDER).label,
	connections: await db
		.select({
			id: bankConnection.id,
			institutionName: bankConnection.institutionName,
			provider: bankConnection.provider,
			status: bankConnection.status,
			consentExpiresAt: bankConnection.consentExpiresAt,
			lastSyncAt: bankConnection.lastSyncAt,
			lastError: bankConnection.lastError
		})
		.from(bankConnection)
		.where(eq(bankConnection.ownerId, locals.user!.id))
		.orderBy(desc(bankConnection.createdAt))
});

const ownConnection = async (id: string, userId: string) => {
	if (!isUuid(id)) return undefined;
	const [row] = await db
		.select()
		.from(bankConnection)
		.where(and(eq(bankConnection.id, id), eq(bankConnection.ownerId, userId)));
	return row;
};

export const actions: Actions = {
	link: async ({ url, cookies }) => {
		const state = randomBytes(16).toString('base64url');
		cookies.set('afdm_bank_state', state, {
			path: '/connexions',
			httpOnly: true,
			sameSite: 'lax',
			secure: true,
			maxAge: 900
		});
		const { url: consentUrl } = await getProvider(BANK_PROVIDER).beginLink({
			redirectUri: `${url.origin}/connexions/retour`,
			state
		});
		// Redirection vers la page de consentement de l’agrégateur bancaire.
		redirect(303, consentUrl, { external: true });
	},

	sync: async ({ request, locals }) => {
		const connection = await ownConnection(
			formText(await request.formData(), 'id'),
			locals.user!.id
		);
		if (!connection) return fail(404, { error: 'Lien introuvable' });
		const report = await syncConnection(connection);
		if (report.error) return fail(502, { error: report.error });
		return { synced: report.inserted };
	},

	/** Supprime le lien (et les jetons) ; les comptes et l'historique déjà récupérés sont conservés. */
	delete: async ({ request, locals }) => {
		const connection = await ownConnection(
			formText(await request.formData(), 'id'),
			locals.user!.id
		);
		if (!connection) return fail(404, { error: 'Lien introuvable' });
		await db.delete(bankConnection).where(eq(bankConnection.id, connection.id));
		return { deleted: true };
	}
};
