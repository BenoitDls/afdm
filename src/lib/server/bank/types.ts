/** Transaction normalisée, quelle que soit sa provenance (agrégateur, CSV, OFX). */
export interface IncomingTransaction {
	/** Identifiant fourni par la banque ou l'agrégateur, s'il existe. */
	externalId?: string;
	/** Date de comptabilisation, AAAA-MM-JJ. */
	bookingDate: string;
	valueDate?: string;
	/** Montant en centimes, négatif pour une dépense. */
	amount: number;
	currency: string;
	label: string;
	counterparty?: string;
	raw: unknown;
}

export interface ProviderAccount {
	externalId: string;
	name: string;
	type: 'checking' | 'savings' | 'card' | 'loan' | 'other';
	currency: string;
	ibanMasked?: string;
	/** Solde en centimes. */
	balance?: number;
}

export interface LinkResult {
	externalId: string;
	institutionName: string;
	consentExpiresAt?: Date;
	/** Données sensibles propres à l'agrégateur ; elles seront chiffrées avant stockage. */
	credentials?: Record<string, unknown>;
}

export interface ConnectionContext {
	externalId: string;
	credentials?: Record<string, unknown>;
}

/**
 * Contrat que doit respecter chaque agrégateur bancaire (factice, Enable Banking, Powens…).
 * Le reste de l'application ne connaît que cette interface.
 */
export interface BankProvider {
	readonly id: string;
	readonly label: string;
	/** Renvoie l'URL vers laquelle rediriger l'utilisateur pour donner son consentement. */
	beginLink(params: { redirectUri: string; state: string }): Promise<{ url: string }>;
	/** Finalise le lien à partir des paramètres reçus sur l'URL de retour. */
	completeLink(params: { query: URLSearchParams }): Promise<LinkResult>;
	listAccounts(connection: ConnectionContext): Promise<ProviderAccount[]>;
	fetchTransactions(
		connection: ConnectionContext,
		accountExternalId: string,
		options: { from: string }
	): Promise<IncomingTransaction[]>;
}
