import { asc } from 'drizzle-orm';
import { visibleAccounts } from '#lib/server/access.ts';
import type { Database } from '#lib/server/db/index.ts';
import { account, category, payee } from '#lib/server/db/schema.ts';

export interface Option {
	id: string;
	label: string;
}

/** Listes de choix (comptes visibles, catégories « Parent › Enfant », tiers) pour les formulaires. */
export async function loadOptions(db: Database, userId: string) {
	const [accounts, categories, payees] = await Promise.all([
		db
			.select({ id: account.id, label: account.name })
			.from(account)
			.where(visibleAccounts(userId))
			.orderBy(asc(account.name)),
		db.select().from(category),
		db.select({ id: payee.id, label: payee.name }).from(payee).orderBy(asc(payee.name))
	]);
	const byId = new Map(categories.map((c) => [c.id, c]));
	const categoryOptions: Option[] = categories
		.map((c) => ({
			id: c.id,
			label: c.parentId ? `${byId.get(c.parentId)?.name} › ${c.name}` : c.name
		}))
		.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
	return {
		accounts: accounts as Option[],
		categories: categoryOptions,
		payees: payees as Option[]
	};
}
