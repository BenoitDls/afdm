import { and, eq, max } from 'drizzle-orm';
import { ENCRYPTION_KEY } from '$app/env/private';
import { getProvider } from '#lib/server/bank/index.ts';
import type { ConnectionContext } from '#lib/server/bank/types.ts';
import { decryptJson } from '#lib/server/crypto.ts';
import { db } from '#lib/server/db/index.ts';
import {
	account,
	bankConnection,
	transaction,
	type BankConnection
} from '#lib/server/db/schema.ts';
import { ingestTransactions } from '#lib/server/ingest.ts';

/** Profondeur d'historique demandée lors de la première synchro d'un compte. */
const INITIAL_HISTORY_DAYS = 730;
/** Recouvrement avec la dernière synchro, pour rattraper les opérations comptabilisées en retard. */
const OVERLAP_DAYS = 10;

const daysAgo = (from: Date, days: number) =>
	new Date(from.getTime() - days * 24 * 3600 * 1000).toISOString().slice(0, 10);

export interface SyncReport {
	connectionId: string;
	accounts: number;
	inserted: number;
	error?: string;
}

/** Récupère comptes, soldes et transactions d'un lien bancaire. */
export async function syncConnection(connection: BankConnection): Promise<SyncReport> {
	const report: SyncReport = { connectionId: connection.id, accounts: 0, inserted: 0 };
	try {
		if (connection.consentExpiresAt && connection.consentExpiresAt < new Date()) {
			await db
				.update(bankConnection)
				.set({ status: 'expired' })
				.where(eq(bankConnection.id, connection.id));
			throw new Error('Consentement expiré : renouvelez le lien bancaire.');
		}

		const provider = getProvider(connection.provider);
		const context: ConnectionContext = {
			externalId: connection.externalId,
			credentials: connection.credentials
				? decryptJson<Record<string, unknown>>(connection.credentials, ENCRYPTION_KEY)
				: undefined
		};

		for (const remote of await provider.listAccounts(context)) {
			const [local] = await db
				.insert(account)
				.values({
					connectionId: connection.id,
					externalId: remote.externalId,
					name: remote.name,
					institutionName: connection.institutionName,
					type: remote.type,
					ownerId: connection.ownerId,
					currency: remote.currency,
					ibanMasked: remote.ibanMasked,
					balance: remote.balance,
					balanceAt: remote.balance === undefined ? null : new Date()
				})
				.onConflictDoUpdate({
					target: [account.connectionId, account.externalId],
					set: {
						balance: remote.balance,
						balanceAt: remote.balance === undefined ? null : new Date(),
						ibanMasked: remote.ibanMasked
					}
				})
				.returning({ id: account.id });

			const [{ latest }] = await db
				.select({ latest: max(transaction.bookingDate) })
				.from(transaction)
				.where(and(eq(transaction.accountId, local.id), eq(transaction.source, 'provider')));
			const from = latest
				? daysAgo(new Date(`${latest}T00:00:00Z`), OVERLAP_DAYS)
				: daysAgo(new Date(), INITIAL_HISTORY_DAYS);

			const incoming = await provider.fetchTransactions(context, remote.externalId, { from });
			const result = await ingestTransactions(db, local.id, incoming, 'provider');
			report.accounts++;
			report.inserted += result.inserted;
		}

		await db
			.update(bankConnection)
			.set({ status: 'active', lastSyncAt: new Date(), lastError: null })
			.where(eq(bankConnection.id, connection.id));
	} catch (error) {
		report.error = (error as Error).message;
		await db
			.update(bankConnection)
			.set({ lastError: report.error })
			.where(eq(bankConnection.id, connection.id));
	}
	return report;
}

export async function syncAllConnections(): Promise<SyncReport[]> {
	const connections = await db
		.select()
		.from(bankConnection)
		.where(eq(bankConnection.status, 'active'));
	const reports: SyncReport[] = [];
	for (const connection of connections) reports.push(await syncConnection(connection));
	return reports;
}
