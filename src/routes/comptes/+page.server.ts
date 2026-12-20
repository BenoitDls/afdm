import { fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { visibleAccounts } from '#lib/server/access.ts';
import { db } from '#lib/server/db/index.ts';
import { account } from '#lib/server/db/schema.ts';
import type { Actions, PageServerLoad } from './$types';
import { formText } from '#lib/server/form.ts';

export const load: PageServerLoad = async ({ locals }) => ({
	accounts: await db
		.select()
		.from(account)
		.where(visibleAccounts(locals.user!.id))
		.orderBy(asc(account.ownership), asc(account.name))
});

const accountForm = z.object({
	name: z.string().trim().min(1, 'Le nom est obligatoire').max(100),
	type: z.enum(['checking', 'savings', 'card', 'loan', 'other']),
	ownership: z.enum(['personal', 'joint'])
});

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const parsed = accountForm.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		await db.insert(account).values({ ...parsed.data, ownerId: locals.user!.id });
		return { created: true };
	},

	/** Seul le propriétaire d'un compte peut le renommer, le partager ou le supprimer. */
	update: async ({ request, locals }) => {
		const form = await request.formData();
		const parsed = accountForm.safeParse(Object.fromEntries(form));
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		const updated = await db
			.update(account)
			.set(parsed.data)
			.where(and(eq(account.id, formText(form, 'id')), eq(account.ownerId, locals.user!.id)))
			.returning({ id: account.id });
		if (updated.length === 0)
			return fail(403, { error: 'Seul le propriétaire peut modifier ce compte.' });
		return { updated: true };
	},

	delete: async ({ request, locals }) => {
		const form = await request.formData();
		const deleted = await db
			.delete(account)
			.where(and(eq(account.id, formText(form, 'id')), eq(account.ownerId, locals.user!.id)))
			.returning({ id: account.id });
		if (deleted.length === 0)
			return fail(403, { error: 'Seul le propriétaire peut supprimer ce compte.' });
		return { deleted: true };
	}
};
