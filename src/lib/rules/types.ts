/** Champs d'une opération sur lesquels une règle peut porter. */
export type ConditionField =
	'imported_payee' | 'payee' | 'account' | 'amount' | 'notes' | 'category';

export type ConditionOp =
	| 'is'
	| 'isNot'
	| 'contains'
	| 'doesNotContain'
	| 'oneOf'
	| 'notOneOf'
	| 'matches'
	| 'gt'
	| 'gte'
	| 'lt'
	| 'lte';

export interface RuleCondition {
	field: ConditionField;
	op: ConditionOp;
	/** Texte, montant en centimes, identifiant (tiers, compte, catégorie) ou liste d'identifiants. */
	value: string | number | string[] | null;
}

export type ActionField = 'payee' | 'category' | 'notes';

export interface RuleAction {
	field: ActionField;
	op: 'set';
	value: string | null;
}

export interface RuleDefinition {
	id: string;
	stage: 'pre' | 'default' | 'post';
	conditionsOp: 'and' | 'or';
	conditions: RuleCondition[];
	actions: RuleAction[];
}

/** Ce que voit et modifie le moteur de règles pour une opération. */
export interface RuleSubject {
	importedPayee: string;
	payeeId: string | null;
	accountId: string;
	amount: number;
	notes: string | null;
	categoryId: string | null;
}

export const FIELD_OPS: Record<ConditionField, ConditionOp[]> = {
	imported_payee: ['contains', 'doesNotContain', 'is', 'isNot', 'oneOf', 'matches'],
	payee: ['is', 'isNot', 'oneOf', 'notOneOf'],
	account: ['is', 'isNot', 'oneOf', 'notOneOf'],
	category: ['is', 'isNot', 'oneOf', 'notOneOf'],
	notes: ['contains', 'doesNotContain', 'is', 'isNot', 'matches'],
	amount: ['is', 'gt', 'gte', 'lt', 'lte']
};
