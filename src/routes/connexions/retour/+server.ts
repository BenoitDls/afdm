import { error, redirect } from '@sveltejs/kit';
import { BANK_PROVIDER, ENCRYPTION_KEY } from '$app/env/private';
import { getProvider } from '#lib/server/bank/index.ts';
import { encryptJson } from '#lib/server/crypto.ts';
import { db } from '#lib/server/db/index.ts';
import { bankConnection } from '#lib/server/db/schema.ts';
import { syncConnection } from '#lib/server/sync/sync.ts';
import type { RequestHandler } from './$types';

/** URL de retour de l'agrégateur après le consentement de l'utilisateur à sa banque. */
export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	const expectedState = cookies.get('afdm_bank_state');
	cookies.delete('afdm_bank_state', { path: '/connexions' });
	if (!expectedState || url.searchParams.get('state') !== expectedState) {
		error(400, 'Lien bancaire expiré ou invalide, recommencez depuis la page Banques.');
	}

	const provider = getProvider(BANK_PROVIDER);
	const link = await provider.completeLink({ query: url.searchParams });
	const [connection] = await db
		.insert(bankConnection)
		.values({
			provider: provider.id,
			externalId: link.externalId,
			institutionName: link.institutionName,
			ownerId: locals.user!.id,
			consentExpiresAt: link.consentExpiresAt,
			credentials: link.credentials ? encryptJson(link.credentials, ENCRYPTION_KEY) : null
		})
		.returning();

	await syncConnection(connection);
	redirect(303, '/connexions');
};
