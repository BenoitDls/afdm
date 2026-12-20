import { fakeProvider } from './fake';
import type { BankProvider } from './types';

const providers: Record<string, BankProvider> = {
	[fakeProvider.id]: fakeProvider
};

export function getProvider(id: string): BankProvider {
	const provider = providers[id];
	if (!provider) throw new Error(`Fournisseur bancaire inconnu : ${id}`);
	return provider;
}
