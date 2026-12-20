import { fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { visibleAccounts } from '#lib/server/access.ts';
import { db } from '#lib/server/db/index.ts';
import { account } from '#lib/server/db/schema.ts';
import { parseBankCsv, type ImportResult } from '#lib/server/import/csv.ts';
import { decodeBankFile } from '#lib/server/import/decode.ts';
import { parseOfx } from '#lib/server/import/ofx.ts';
import { ingestTransactions } from '#lib/server/ingest.ts';
import type { Actions, PageServerLoad } from './$types';
import { formText, isUuid } from '#lib/server/form.ts';

const MAX_SIZE = 10 * 1024 * 1024;

export const load: PageServerLoad = async ({ locals }) => ({
	accounts: await db
		.select({ id: account.id, name: account.name })
		.from(account)
		.where(visibleAccounts(locals.user!.id))
		.orderBy(asc(account.name))
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const file = form.get('file');
		const accountId = formText(form, 'accountId');

		if (!(file instanceof File) || file.size === 0)
			return fail(400, { error: 'Choisissez un fichier.' });
		if (file.size > MAX_SIZE)
			return fail(400, { error: 'Fichier trop volumineux (10 Mo maximum).' });

		const [target] = isUuid(accountId)
			? await db
					.select({ id: account.id, currency: account.currency })
					.from(account)
					.where(and(eq(account.id, accountId), visibleAccounts(locals.user!.id)))
			: [];
		if (!target) return fail(400, { error: 'Choisissez un compte.' });

		const text = decodeBankFile(new Uint8Array(await file.arrayBuffer()));
		const isOfx = /\.(ofx|qfx)$/i.test(file.name) || /<OFX>/i.test(text.slice(0, 2000));

		let parsed: ImportResult & { balance?: number };
		try {
			parsed = isOfx ? parseOfx(text) : parseBankCsv(text, target.currency);
		} catch (error) {
			return fail(400, { error: (error as Error).message });
		}

		const result = await ingestTransactions(
			db,
			target.id,
			parsed.transactions,
			isOfx ? 'ofx' : 'csv'
		);
		if (parsed.balance !== undefined) {
			await db
				.update(account)
				.set({ balance: parsed.balance, balanceAt: new Date() })
				.where(eq(account.id, target.id));
		}

		return {
			success: true,
			fileName: file.name,
			...result,
			errors: parsed.errors.slice(0, 20),
			errorCount: parsed.errors.length
		};
	}
};
