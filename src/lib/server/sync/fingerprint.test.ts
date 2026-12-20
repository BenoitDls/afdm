import { describe, expect, it } from 'vitest';
import { withFingerprints } from './fingerprint';
import type { IncomingTransaction } from '#lib/server/bank/types.ts';

const tx = (overrides: Partial<IncomingTransaction> = {}): IncomingTransaction => ({
	bookingDate: '2026-01-02',
	amount: -450,
	currency: 'EUR',
	label: 'CB BOULANGERIE',
	raw: {},
	...overrides
});

describe('withFingerprints', () => {
	it('utilise l’identifiant externe quand il existe', () => {
		expect(withFingerprints([tx({ externalId: 'abc' })])[0].fingerprint).toBe('ext:abc');
	});

	it('donne la même empreinte à la même opération, malgré la casse et les espaces', () => {
		const [a] = withFingerprints([tx()]);
		const [b] = withFingerprints([tx({ label: '  cb   Boulangerie ' })]);
		expect(a.fingerprint).toBe(b.fingerprint);
	});

	it('distingue deux opérations identiques le même jour (deux cafés)', () => {
		const [a, b] = withFingerprints([tx(), tx()]);
		expect(a.fingerprint).not.toBe(b.fingerprint);
	});

	it('reste stable quand le même relevé est réimporté avec plus d’opérations', () => {
		const first = withFingerprints([tx(), tx({ amount: -100 })]);
		const second = withFingerprints([tx({ amount: -999 }), tx(), tx({ amount: -100 }), tx()]);
		const known = new Set(first.map((t) => t.fingerprint));
		expect(second.filter((t) => !known.has(t.fingerprint)).map((t) => t.amount)).toEqual([
			-999, -450
		]);
	});
});
