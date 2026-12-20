import { and, asc, eq, gte, isNull, lt, ne, or, sql, sum } from 'drizzle-orm';
import { visibleAccounts } from '#lib/server/access.ts';
import { db } from '#lib/server/db/index.ts';
import { account, category, transaction } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

const firstOfMonth = (date: Date, offset = 0) =>
	new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))
		.toISOString()
		.slice(0, 10);

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;
	const accounts = await db
		.select()
		.from(account)
		.where(visibleAccounts(userId))
		.orderBy(asc(account.ownership), asc(account.name));

	const now = new Date();
	const spending = async (from: string, to: string) => {
		const [row] = await db
			.select({ total: sum(transaction.amount).mapWith(Number) })
			.from(transaction)
			.innerJoin(account, eq(transaction.accountId, account.id))
			.leftJoin(category, eq(transaction.categoryId, category.id))
			.where(
				and(
					visibleAccounts(userId),
					lt(transaction.amount, 0),
					gte(transaction.bookingDate, from),
					lt(transaction.bookingDate, to),
					or(isNull(category.kind), ne(category.kind, 'transfer'))
				)
			);
		return -(row?.total ?? 0);
	};

	// Même période le mois précédent, pour une comparaison à date.
	const sameDayLastMonth = new Date(
		Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, now.getUTCDate() + 1)
	)
		.toISOString()
		.slice(0, 10);

	const [thisMonth, lastMonthToDate] = await Promise.all([
		spending(firstOfMonth(now), firstOfMonth(now, 1)),
		spending(
			firstOfMonth(now, -1),
			sameDayLastMonth < firstOfMonth(now) ? sameDayLastMonth : firstOfMonth(now)
		)
	]);

	const uncategorized = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(transaction)
		.innerJoin(account, eq(transaction.accountId, account.id))
		.where(and(visibleAccounts(userId), isNull(transaction.categoryId)));

	return {
		accounts,
		total: accounts.reduce((acc, a) => acc + (a.balance ?? 0), 0),
		thisMonth,
		lastMonthToDate,
		uncategorized: uncategorized[0]?.count ?? 0
	};
};
