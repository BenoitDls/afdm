import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq, gte, ilike, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { visibleAccounts } from '#lib/server/access.ts';
import { db } from '#lib/server/db/index.ts';
import { account, category, payee, transaction } from '#lib/server/db/schema.ts';
import { learnCategory } from '#lib/server/rules/index.ts';
import type { Actions, PageServerLoad } from './$types';
import { formText, isUuid } from '#lib/server/form.ts';

const PAGE_SIZE = 100;
const isDate = (value: string | null) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

export const load: PageServerLoad = async ({ locals, url }) => {
	const userId = locals.user!.id;
	const params = url.searchParams;
	const filters = {
		compte: params.get('compte') ?? '',
		du: params.get('du') ?? '',
		au: params.get('au') ?? '',
		q: params.get('q') ?? '',
		categorie: params.get('categorie') ?? '',
		tiers: params.get('tiers') ?? ''
	};
	const page = Math.max(1, Number(params.get('page')) || 1);

	const conditions: (SQL | undefined)[] = [visibleAccounts(userId)];
	if (isUuid(filters.compte)) conditions.push(eq(transaction.accountId, filters.compte));
	if (isDate(filters.du)) conditions.push(gte(transaction.bookingDate, filters.du));
	if (isDate(filters.au)) conditions.push(lte(transaction.bookingDate, filters.au));
	if (isUuid(filters.tiers)) conditions.push(eq(transaction.payeeId, filters.tiers));
	if (filters.q) {
		const escaped = filters.q.replace(/[\\%_]/g, (c) => `\\${c}`);
		conditions.push(
			or(ilike(transaction.label, `%${escaped}%`), ilike(payee.name, `%${escaped}%`))
		);
	}
	if (filters.categorie === 'aucune') conditions.push(isNull(transaction.categoryId));
	else if (isUuid(filters.categorie))
		conditions.push(eq(transaction.categoryId, filters.categorie));
	const where = and(...conditions);

	const [rows, [{ total }], accounts, categories] = await Promise.all([
		db
			.select({
				id: transaction.id,
				bookingDate: transaction.bookingDate,
				label: transaction.label,
				payeeId: transaction.payeeId,
				payeeName: payee.name,
				amount: transaction.amount,
				currency: transaction.currency,
				categoryId: transaction.categoryId,
				categorySource: transaction.categorySource,
				accountName: account.name
			})
			.from(transaction)
			.innerJoin(account, eq(transaction.accountId, account.id))
			.leftJoin(payee, eq(transaction.payeeId, payee.id))
			.where(where)
			.orderBy(desc(transaction.bookingDate), desc(transaction.createdAt))
			.limit(PAGE_SIZE)
			.offset((page - 1) * PAGE_SIZE),
		db
			.select({
				total: sql<number>`count(*)::int`,
				sum: sql<number>`coalesce(sum(${transaction.amount}), 0)::bigint`
			})
			.from(transaction)
			.innerJoin(account, eq(transaction.accountId, account.id))
			.leftJoin(payee, eq(transaction.payeeId, payee.id))
			.where(where),
		db
			.select({ id: account.id, name: account.name })
			.from(account)
			.where(visibleAccounts(userId))
			.orderBy(asc(account.name)),
		db.select().from(category).orderBy(asc(category.name))
	]);

	// Catégories triées « Parent › Enfant » pour les listes déroulantes.
	const byId = new Map(categories.map((c) => [c.id, c]));
	const categoryOptions = categories
		.map((c) => ({
			id: c.id,
			label: c.parentId ? `${byId.get(c.parentId)?.name} › ${c.name}` : c.name
		}))
		.sort((a, b) => a.label.localeCompare(b.label, 'fr'));

	return {
		transactions: rows,
		total,
		page,
		pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
		filters,
		accounts,
		categoryOptions
	};
};

export const actions: Actions = {
	categorize: async ({ request, locals }) => {
		const form = await request.formData();
		const id = formText(form, 'id');
		const categoryId = formText(form, 'categoryId') || null;
		if (!isUuid(id) || (categoryId && !isUuid(categoryId)))
			return fail(400, { error: 'Requête invalide' });

		const [visible] = await db
			.select({ id: transaction.id, payeeId: transaction.payeeId })
			.from(transaction)
			.innerJoin(account, eq(transaction.accountId, account.id))
			.where(and(eq(transaction.id, id), visibleAccounts(locals.user!.id)));
		if (!visible) return fail(404, { error: 'Opération introuvable' });

		await db
			.update(transaction)
			.set({ categoryId, categorySource: categoryId ? 'manual' : null })
			.where(eq(transaction.id, id));

		// Apprentissage : ce tiers ira désormais dans cette catégorie.
		const learned =
			categoryId && visible.payeeId ? await learnCategory(db, visible.payeeId, categoryId) : 0;
		return { learned };
	}
};
