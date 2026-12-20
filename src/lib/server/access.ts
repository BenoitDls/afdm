import { eq, or } from 'drizzle-orm';
import { account } from '#lib/server/db/schema.ts';

/**
 * Comptes visibles par un membre du foyer : ses comptes personnels et tous les comptes joints.
 * À utiliser dans toute requête qui lit des comptes ou des transactions.
 */
export const visibleAccounts = (userId: string) =>
	or(eq(account.ownership, 'joint'), eq(account.ownerId, userId));
