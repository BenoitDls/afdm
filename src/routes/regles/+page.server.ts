import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { rule } from '#lib/server/db/schema.ts';
import { formText, isUuid } from '#lib/server/form.ts';
import { loadOptions } from '#lib/server/options.ts';
import { rankRules } from '#lib/server/rules/engine.ts';
import { reapplyRules } from '#lib/server/rules/index.ts';
import { ruleInput } from '#lib/server/rules/schema.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	rules: rankRules(await db.select().from(rule).orderBy(desc(rule.updatedAt))),
	options: await loadOptions(db, locals.user!.id)
});

export const actions: Actions = {
	save: async ({ request }) => {
		const form = await request.formData();
		let data: unknown;
		try {
			data = JSON.parse(formText(form, 'rule'));
		} catch {
			return fail(400, { error: 'Règle illisible' });
		}
		const parsed = ruleInput.safeParse(data);
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });

		const id = formText(form, 'id');
		if (id && isUuid(id)) {
			await db
				.update(rule)
				.set({ ...parsed.data, updatedAt: new Date() })
				.where(eq(rule.id, id));
		} else {
			await db.insert(rule).values(parsed.data);
		}
		return { saved: true };
	},

	delete: async ({ request }) => {
		const id = formText(await request.formData(), 'id');
		if (isUuid(id)) await db.delete(rule).where(eq(rule.id, id));
		return { deleted: true };
	},

	reapply: async () => {
		const changed = await reapplyRules(db);
		return { reapplied: changed };
	}
};
