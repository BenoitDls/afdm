import { createHash } from 'node:crypto';
import type { IncomingTransaction } from '#lib/server/bank/types.ts';

const normalizeLabel = (label: string) => label.toUpperCase().replace(/\s+/g, ' ').trim();

/**
 * Ajoute à chaque transaction une empreinte stable servant au dédoublonnage :
 * l'identifiant de la banque s'il existe, sinon un hachage de la date, du montant et du libellé.
 * Les opérations identiques d'un même jour sont numérotées dans leur ordre d'apparition,
 * pour que deux cafés au même prix restent deux opérations distinctes.
 */
export function withFingerprints<T extends IncomingTransaction>(
	transactions: T[]
): (T & { fingerprint: string })[] {
	const occurrences = new Map<string, number>();
	return transactions.map((transaction) => {
		if (transaction.externalId) {
			return { ...transaction, fingerprint: `ext:${transaction.externalId}` };
		}
		const key = [
			transaction.bookingDate,
			transaction.amount,
			normalizeLabel(transaction.label)
		].join('|');
		const occurrence = (occurrences.get(key) ?? 0) + 1;
		occurrences.set(key, occurrence);
		const hash = createHash('sha256').update(`${key}|${occurrence}`).digest('hex').slice(0, 32);
		return { ...transaction, fingerprint: `h:${hash}` };
	});
}
