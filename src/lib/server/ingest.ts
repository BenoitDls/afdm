import { eq, isNull, or } from 'drizzle-orm';
import type { IncomingTransaction } from '#lib/server/bank/types.ts';
import { categorize } from '#lib/server/categorize.ts';
import { withFingerprints } from '#lib/server/sync/fingerprint.ts';
import type { Database } from '#lib/server/db/index.ts';
import { categorizationRule, transaction } from '#lib/server/db/schema.ts';

export interface IngestResult {
	received: number;
	inserted: number;
	duplicates: number;
}

/**
 * Enregistre des transactions pour un compte : calcule les empreintes, applique les règles
 * de catégorisation et ignore celles déjà connues. Sert à la synchro comme aux imports.
 */
export async function ingestTransactions(
	db: Database,
	accountId: string,
	incoming: IncomingTransaction[],
	source: 'provider' | 'csv' | 'ofx' | 'manual'
): Promise<IngestResult> {
	if (incoming.length === 0) return { received: 0, inserted: 0, duplicates: 0 };

	const rules = await db
		.select()
		.from(categorizationRule)
		.where(or(isNull(categorizationRule.accountId), eq(categorizationRule.accountId, accountId)));

	const rows = withFingerprints(incoming).map((t) => {
		const categoryId = categorize({ label: t.label, amount: t.amount, accountId }, rules);
		return {
			accountId,
			fingerprint: t.fingerprint,
			externalId: t.externalId ?? null,
			bookingDate: t.bookingDate,
			valueDate: t.valueDate ?? null,
			amount: t.amount,
			currency: t.currency,
			label: t.label,
			counterparty: t.counterparty ?? null,
			source,
			raw: t.raw ?? null,
			categoryId,
			categorySource: categoryId ? ('rule' as const) : null
		};
	});

	let inserted = 0;
	for (let i = 0; i < rows.length; i += 500) {
		const result = await db
			.insert(transaction)
			.values(rows.slice(i, i + 500))
			.onConflictDoNothing({ target: [transaction.accountId, transaction.fingerprint] })
			.returning({ id: transaction.id });
		inserted += result.length;
	}
	return { received: rows.length, inserted, duplicates: rows.length - inserted };
}
