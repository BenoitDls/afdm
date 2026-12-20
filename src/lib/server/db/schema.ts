import { sql } from 'drizzle-orm';
import type { RuleAction, RuleCondition } from '#lib/rules/types.ts';
import {
	bigint,
	date,
	index,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	type AnyPgColumn
} from 'drizzle-orm/pg-core';

// Tous les montants sont stockés en centimes (entiers) pour éviter les erreurs d'arrondi.
const cents = (name: string) => bigint(name, { mode: 'number' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** Un membre du foyer, identifié par son compte OIDC (Pocket ID). */
export const user = pgTable('user', {
	id: uuid('id').primaryKey().defaultRandom(),
	oidcSubject: text('oidc_subject').notNull().unique(),
	email: text('email'),
	name: text('name').notNull(),
	createdAt: createdAt()
});

export const session = pgTable('session', {
	/** Empreinte SHA-256 du jeton de session : le jeton lui-même n'est jamais stocké. */
	id: text('id').primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

export const connectionStatus = pgEnum('connection_status', ['active', 'expired', 'error']);

/** Un lien avec une banque via un agrégateur (consentement DSP2). */
export const bankConnection = pgTable(
	'bank_connection',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		provider: text('provider').notNull(),
		externalId: text('external_id').notNull(),
		institutionName: text('institution_name').notNull(),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		status: connectionStatus('status').notNull().default('active'),
		consentExpiresAt: timestamp('consent_expires_at', { withTimezone: true }),
		/** Jetons de l'agrégateur, chiffrés (AES-256-GCM). */
		credentials: text('credentials'),
		lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
		lastError: text('last_error'),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('bank_connection_provider_external_idx').on(t.provider, t.externalId)]
);

export const accountType = pgEnum('account_type', ['checking', 'savings', 'card', 'loan', 'other']);
export const accountOwnership = pgEnum('account_ownership', ['personal', 'joint']);

/**
 * Un compte bancaire. Un compte « personal » n'est visible que par son propriétaire ;
 * un compte « joint » est visible par tout le foyer.
 */
export const account = pgTable(
	'account',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		connectionId: uuid('connection_id').references(() => bankConnection.id, {
			onDelete: 'set null'
		}),
		externalId: text('external_id'),
		name: text('name').notNull(),
		institutionName: text('institution_name'),
		type: accountType('type').notNull().default('checking'),
		ownership: accountOwnership('ownership').notNull().default('personal'),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		currency: text('currency').notNull().default('EUR'),
		ibanMasked: text('iban_masked'),
		balance: cents('balance'),
		balanceAt: timestamp('balance_at', { withTimezone: true }),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('account_connection_external_idx').on(t.connectionId, t.externalId)]
);

export const categoryKind = pgEnum('category_kind', ['expense', 'income', 'transfer']);

/** Catégories communes au foyer, sur deux niveaux (catégorie / sous-catégorie). */
export const category = pgTable('category', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	parentId: uuid('parent_id').references((): AnyPgColumn => category.id, {
		onDelete: 'cascade'
	}),
	kind: categoryKind('kind').notNull().default('expense'),
	color: text('color'),
	createdAt: createdAt()
});

export const transactionSource = pgEnum('transaction_source', ['provider', 'csv', 'ofx', 'manual']);
export const categorySource = pgEnum('category_source', ['rule', 'manual']);

export const transaction = pgTable(
	'transaction',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		accountId: uuid('account_id')
			.notNull()
			.references(() => account.id, { onDelete: 'cascade' }),
		/** Identifiant stable servant au dédoublonnage (voir lib/server/sync/fingerprint.ts). */
		fingerprint: text('fingerprint').notNull(),
		externalId: text('external_id'),
		bookingDate: date('booking_date').notNull(),
		valueDate: date('value_date'),
		amount: cents('amount').notNull(),
		currency: text('currency').notNull().default('EUR'),
		/** Libellé importé, tel que fourni par la banque (jamais modifié). */
		label: text('label').notNull(),
		counterparty: text('counterparty'),
		source: transactionSource('source').notNull(),
		/** Donnée brute reçue, conservée pour pouvoir re-catégoriser sans re-télécharger. */
		raw: jsonb('raw'),
		payeeId: uuid('payee_id').references(() => payee.id, { onDelete: 'set null' }),
		categoryId: uuid('category_id').references(() => category.id, { onDelete: 'set null' }),
		categorySource: categorySource('category_source'),
		note: text('note'),
		createdAt: createdAt()
	},
	(t) => [
		uniqueIndex('transaction_account_fingerprint_idx').on(t.accountId, t.fingerprint),
		index('transaction_account_date_idx').on(t.accountId, t.bookingDate),
		index('transaction_category_idx').on(t.categoryId),
		index('transaction_payee_idx').on(t.payeeId)
	]
);

/** Tiers : le nom propre d'un commerçant ou d'une personne (« Carrefour »), commun au foyer. */
export const payee = pgTable(
	'payee',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		name: text('name').notNull(),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('payee_name_idx').on(sql`lower(${t.name})`)]
);

export const ruleStage = pgEnum('rule_stage', ['pre', 'default', 'post']);
export const ruleConditionsOp = pgEnum('rule_conditions_op', ['and', 'or']);

/**
 * Règle automatique, sur le modèle d'Actual Budget : des conditions (reliées par ET ou OU)
 * et des actions. Les règles tournent en trois étapes (pre, default, post) ; dans une étape,
 * les plus précises passent en dernier et l'emportent. Voir lib/server/rules/.
 */
export const rule = pgTable('rule', {
	id: uuid('id').primaryKey().defaultRandom(),
	stage: ruleStage('stage').notNull().default('default'),
	conditionsOp: ruleConditionsOp('conditions_op').notNull().default('and'),
	conditions: jsonb('conditions').$type<RuleCondition[]>().notNull(),
	actions: jsonb('actions').$type<RuleAction[]>().notNull(),
	createdAt: createdAt(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

/** Enveloppe mensuelle par catégorie, commune au foyer. */
export const budget = pgTable(
	'budget',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		categoryId: uuid('category_id')
			.notNull()
			.references(() => category.id, { onDelete: 'cascade' }),
		/** Premier jour du mois concerné. */
		month: date('month').notNull(),
		amount: cents('amount').notNull(),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('budget_category_month_idx').on(t.categoryId, t.month)]
);

export type User = typeof user.$inferSelect;
export type Account = typeof account.$inferSelect;
export type BankConnection = typeof bankConnection.$inferSelect;
export type Transaction = typeof transaction.$inferSelect;
export type Category = typeof category.$inferSelect;
export type Payee = typeof payee.$inferSelect;
export type Rule = typeof rule.$inferSelect;
