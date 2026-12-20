import { describe, expect, it } from 'vitest';
import { fakeProvider } from './fake';

describe('fournisseur factice', () => {
	it('renvoie les mêmes opérations à chaque appel (identifiants stables)', async () => {
		const connection = { externalId: 'demo' };
		const first = await fakeProvider.fetchTransactions(connection, 'courant', {
			from: '2026-01-01'
		});
		const second = await fakeProvider.fetchTransactions(connection, 'courant', {
			from: '2026-01-01'
		});
		expect(first.length).toBeGreaterThan(30);
		expect(second).toEqual(first);
		expect(new Set(first.map((t) => t.externalId)).size).toBe(first.length);
	});

	it('suit le parcours de consentement', async () => {
		const { url } = await fakeProvider.beginLink({
			redirectUri: 'https://afdm.test/connexions/retour',
			state: 'xyz'
		});
		const query = new URL(url).searchParams;
		expect(query.get('state')).toBe('xyz');
		const link = await fakeProvider.completeLink({ query });
		expect(link.consentExpiresAt!.getTime()).toBeGreaterThan(Date.now());
	});
});
