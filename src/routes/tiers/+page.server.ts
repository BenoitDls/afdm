import { fail } from '@sveltejs/kit';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { payee, transaction } from '#lib/server/db/schema.ts';
import { formText, isUuid } from '#lib/server/form.ts';
import { deleteUnusedPayees, renamePayee } from '#lib/server/rules/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	payees: await db
		.select({
			id: payee.id,
			name: payee.name,
			count: sql<number>`count(${transaction.id})::int`
		})
		.from(payee)
		.leftJoin(transaction, eq(transaction.payeeId, payee.id))
		.groupBy(payee.id)
		.orderBy(asc(payee.name))
});

export const actions: Actions = {
	rename: async ({ request }) => {
		const form = await request.formData();
		const id = formText(form, 'id');
		const name = formText(form, 'name').replace(/\s+/g, ' ');
		if (!isUuid(id) || !name) return fail(400, { error: 'Nom requis' });
		if (name.length > 100) return fail(400, { error: 'Nom trop long' });
		await renamePayee(db, id, name);
		return { renamed: true };
	},

	cleanup: async () => ({ removed: await deleteUnusedPayees(db) })
};
