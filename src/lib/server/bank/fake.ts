import type { BankProvider, IncomingTransaction, ProviderAccount } from './types';

/** Pseudo-aléatoire déterministe : la même date donne toujours les mêmes opérations. */
function seeded(seed: string) {
	let h = 2166136261;
	for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		return ((h ^= h >>> 16) >>> 0) / 4294967296;
	};
}

const SHOPS = [
	{ label: 'CB CARREFOUR MARKET', min: 1500, max: 9000 },
	{ label: 'CB BOULANGERIE DU COIN', min: 120, max: 900 },
	{ label: 'CB SNCF CONNECT', min: 2000, max: 8000 },
	{ label: 'CB PHARMACIE CENTRALE', min: 500, max: 3000 },
	{ label: 'CB TOTALENERGIES', min: 4000, max: 7500 },
	{ label: 'PAYPAL *AMAZON', min: 1000, max: 6000 }
];

const MONTHLY = [
	{ day: 1, label: 'PRLV SEPA LOYER SCI DES TILLEULS', amount: -85000 },
	{ day: 5, label: 'PRLV SEPA EDF CLIENTS PARTICULIERS', amount: -7800 },
	{ day: 8, label: 'PRLV SEPA FREE MOBILE', amount: -1999 },
	{ day: 12, label: 'PRLV SEPA NETFLIX.COM', amount: -1399 },
	{ day: 28, label: 'VIR SEPA SALAIRE ACME SAS', amount: 265000 }
];

const ACCOUNTS: ProviderAccount[] = [
	{
		externalId: 'courant',
		name: 'Compte courant (démo)',
		type: 'checking',
		currency: 'EUR',
		ibanMasked: 'FR76 •••• •••• 1234',
		balance: 184237
	},
	{
		externalId: 'livret-a',
		name: 'Livret A (démo)',
		type: 'savings',
		currency: 'EUR',
		ibanMasked: 'FR76 •••• •••• 5678',
		balance: 1250000
	}
];

/** Fournisseur factice : simule une banque pour développer sans agrégateur réel. */
export const fakeProvider: BankProvider = {
	id: 'fake',
	label: 'Banque de démonstration',

	beginLink({ redirectUri, state }) {
		const url = new URL(redirectUri);
		url.searchParams.set('code', 'demo');
		url.searchParams.set('state', state);
		return Promise.resolve({ url: url.toString() });
	},

	completeLink({ query }) {
		if (query.get('code') !== 'demo') {
			return Promise.reject(new Error('Code de consentement invalide'));
		}
		return Promise.resolve({
			externalId: `demo-${crypto.randomUUID()}`,
			institutionName: 'Banque de démonstration',
			consentExpiresAt: new Date(Date.now() + 180 * 24 * 3600 * 1000),
			credentials: { token: 'jeton-factice' }
		});
	},

	listAccounts() {
		return Promise.resolve(ACCOUNTS);
	},

	fetchTransactions(_connection, accountExternalId, { from }) {
		const transactions: IncomingTransaction[] = [];
		const today = new Date();
		for (
			let day = new Date(`${from}T00:00:00Z`);
			day <= today;
			day = new Date(day.getTime() + 24 * 3600 * 1000)
		) {
			const date = day.toISOString().slice(0, 10);
			const push = (n: number, label: string, amount: number) =>
				transactions.push({
					externalId: `${accountExternalId}-${date}-${n}`,
					bookingDate: date,
					amount,
					currency: 'EUR',
					label,
					raw: { provider: 'fake', date, label, amount }
				});

			if (accountExternalId === 'livret-a') {
				if (day.getUTCDate() === 2) push(0, 'VIR EPARGNE MENSUELLE', 20000);
				continue;
			}
			MONTHLY.filter((m) => m.day === day.getUTCDate()).forEach((m, i) =>
				push(i, m.label, m.amount)
			);
			const random = seeded(`${accountExternalId}-${date}`);
			const purchases = Math.floor(random() * 3);
			for (let i = 0; i < purchases; i++) {
				const shop = SHOPS[Math.floor(random() * SHOPS.length)];
				push(10 + i, shop.label, -Math.round(shop.min + random() * (shop.max - shop.min)));
			}
			if (day.getUTCDate() === 2) push(20, 'VIR EPARGNE MENSUELLE', -20000);
		}
		return Promise.resolve(transactions);
	}
};
