export const FIELD_LABELS = {
	imported_payee: 'Libellé importé',
	payee: 'Tiers',
	account: 'Compte',
	category: 'Catégorie',
	notes: 'Notes',
	amount: 'Montant'
} as const;

export const OP_LABELS = {
	is: 'est',
	isNot: 'n’est pas',
	contains: 'contient',
	doesNotContain: 'ne contient pas',
	oneOf: 'est l’un de',
	notOneOf: 'n’est aucun de',
	matches: 'correspond à la regex',
	gt: 'est supérieur à',
	gte: 'est supérieur ou égal à',
	lt: 'est inférieur à',
	lte: 'est inférieur ou égal à'
} as const;

export const STAGE_LABELS = {
	pre: 'Avant (renommage)',
	default: 'Normal',
	post: 'Après'
} as const;

/** Champs dont la valeur est un identifiant choisi dans une liste. */
export const ID_FIELDS = ['payee', 'account', 'category'] as const;
