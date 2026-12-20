import type { IncomingTransaction } from '#lib/server/bank/types.ts';
import type { Database } from '#lib/server/db/index.ts';
import { transaction } from '#lib/server/db/schema.ts';
import { classify, loadRules, payeeDirectory } from '#lib/server/rules/index.ts';
import { withFingerprints } from '#lib/server/sync/fingerprint.ts';

export interface IngestResult {
	received: number;
	inserted: number;
	duplicates: number;
}

/**
 * Enregistre des transactions pour un compte : calcule les empreintes, détermine le tiers
 * et applique les règles, puis ignore celles déjà connues. Sert à la synchro comme aux imports.
 */
export async function ingestTransactions(
	db: Database,
	accountId: string,
	incoming: IncomingTransaction[],
	source: 'provider' | 'csv' | 'ofx' | 'manual'
): Promise<IngestResult> {
	if (incoming.length === 0) return { received: 0, inserted: 0, duplicates: 0 };

	const rules = await loadRules(db);
	const payees = await payeeDirectory(db);

	const rows = [];
	for (const t of withFingerprints(incoming)) {
		const result = await classify(
			{
				importedPayee: t.label,
				accountId,
				amount: t.amount,
				notes: null,
				categoryId: null
			},
			rules,
			payees
		);
		rows.push({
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
			payeeId: result.payeeId,
			note: result.notes,
			categoryId: result.categoryId,
			categorySource: result.categoryId ? ('rule' as const) : null
		});
	}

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
