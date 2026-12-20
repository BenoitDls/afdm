import type { RuleCondition, RuleDefinition, RuleSubject } from '#lib/rules/types.ts';

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();

const STAGE_ORDER = { pre: 0, default: 1, post: 2 } as const;

/** Poids d'une condition : plus elle est précise, plus la règle passe tard (et l'emporte). */
const OP_SCORE: Record<RuleCondition['op'], number> = {
	is: 10,
	oneOf: 9,
	isNot: 2,
	notOneOf: 2,
	gt: 2,
	gte: 2,
	lt: 2,
	lte: 2,
	contains: 1,
	doesNotContain: 1,
	matches: 1
};

const score = (rule: RuleDefinition) =>
	rule.conditions.reduce((total, condition) => total + OP_SCORE[condition.op], 0);

/** Ordre d'exécution : par étape, puis de la règle la plus générale à la plus précise. */
export function rankRules<T extends RuleDefinition>(rules: T[]): T[] {
	return [...rules].sort(
		(a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || score(a) - score(b)
	);
}

function fieldValue(subject: RuleSubject, condition: RuleCondition) {
	switch (condition.field) {
		case 'imported_payee':
			return subject.importedPayee;
		case 'payee':
			return subject.payeeId;
		case 'account':
			return subject.accountId;
		case 'category':
			return subject.categoryId;
		case 'notes':
			return subject.notes ?? '';
		case 'amount':
			return subject.amount;
	}
}

function test(subject: RuleSubject, condition: RuleCondition): boolean {
	const actual = fieldValue(subject, condition);
	const expected = condition.value;

	if (typeof actual === 'number' || condition.field === 'amount') {
		const a = Number(actual);
		const b = Number(expected);
		if (!Number.isFinite(b)) return false;
		switch (condition.op) {
			case 'is':
				return a === b;
			case 'gt':
				return a > b;
			case 'gte':
				return a >= b;
			case 'lt':
				return a < b;
			case 'lte':
				return a <= b;
			default:
				return false;
		}
	}

	const text = typeof actual === 'string' ? fold(actual) : '';
	const list = Array.isArray(expected) ? expected.map(String) : [];
	const value = typeof expected === 'string' ? expected : '';
	const isTextField = condition.field === 'imported_payee' || condition.field === 'notes';
	const same = (a: string, b: string) => (isTextField ? fold(a) === fold(b) : a === b);

	switch (condition.op) {
		case 'is':
			return actual !== null && same(String(actual), value);
		case 'isNot':
			return actual === null || !same(String(actual), value);
		case 'contains':
			return value !== '' && text.includes(fold(value));
		case 'doesNotContain':
			return value === '' || !text.includes(fold(value));
		case 'oneOf':
			return actual !== null && list.some((item) => same(String(actual), item));
		case 'notOneOf':
			return actual === null || !list.some((item) => same(String(actual), item));
		case 'matches':
			try {
				return typeof actual === 'string' && new RegExp(value, 'i').test(actual);
			} catch {
				return false;
			}
		default:
			return false;
	}
}

export function ruleMatches(subject: RuleSubject, rule: RuleDefinition): boolean {
	if (rule.conditions.length === 0) return false;
	return rule.conditionsOp === 'or'
		? rule.conditions.some((condition) => test(subject, condition))
		: rule.conditions.every((condition) => test(subject, condition));
}

/**
 * Applique les règles à une opération et renvoie l'opération modifiée.
 * Chaque règle voit le résultat des précédentes (un tiers renommé en « pre » peut servir
 * à catégoriser en « default »).
 */
export function runRules(subject: RuleSubject, rules: RuleDefinition[]): RuleSubject {
	const result = { ...subject };
	for (const rule of rankRules(rules)) {
		if (!ruleMatches(result, rule)) continue;
		for (const action of rule.actions) {
			if (action.field === 'payee') result.payeeId = action.value;
			else if (action.field === 'category') result.categoryId = action.value;
			else if (action.field === 'notes') result.notes = action.value;
		}
	}
	return result;
}
