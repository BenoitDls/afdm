import { describe, expect, it } from 'vitest';
import { rankRules, runRules } from './engine';
import type { RuleDefinition, RuleSubject } from '#lib/rules/types.ts';

const subject = (overrides: Partial<RuleSubject> = {}): RuleSubject => ({
	importedPayee: 'CB CARREFOUR MARKET 02/01',
	payeeId: null,
	accountId: 'joint',
	amount: -4520,
	notes: null,
	categoryId: null,
	...overrides
});

let n = 0;
const rule = (r: Partial<RuleDefinition>): RuleDefinition => ({
	id: `r${n++}`,
	stage: 'default',
	conditionsOp: 'and',
	conditions: [],
	actions: [],
	...r
});

describe('runRules', () => {
	it('applique une règle « contient » sans tenir compte de la casse ni des accents', () => {
		const result = runRules(subject({ importedPayee: 'Prélèvement EDF' }), [
			rule({
				conditions: [{ field: 'imported_payee', op: 'contains', value: 'prelevement edf' }],
				actions: [{ field: 'category', op: 'set', value: 'energie' }]
			})
		]);
		expect(result.categoryId).toBe('energie');
	});

	it('enchaîne les étapes : le renommage (pre) sert à la catégorisation (default)', () => {
		const rules = [
			rule({
				stage: 'default',
				conditions: [{ field: 'payee', op: 'is', value: 'carrefour' }],
				actions: [{ field: 'category', op: 'set', value: 'courses' }]
			}),
			rule({
				stage: 'pre',
				conditions: [{ field: 'imported_payee', op: 'contains', value: 'carrefour' }],
				actions: [{ field: 'payee', op: 'set', value: 'carrefour' }]
			})
		];
		expect(runRules(subject(), rules)).toMatchObject({
			payeeId: 'carrefour',
			categoryId: 'courses'
		});
	});

	it('fait gagner la règle la plus précise', () => {
		const rules = [
			rule({
				conditions: [
					{ field: 'imported_payee', op: 'contains', value: 'carrefour' },
					{ field: 'account', op: 'is', value: 'joint' }
				],
				actions: [{ field: 'category', op: 'set', value: 'courses-communes' }]
			}),
			rule({
				conditions: [{ field: 'imported_payee', op: 'contains', value: 'carrefour' }],
				actions: [{ field: 'category', op: 'set', value: 'courses' }]
			})
		];
		expect(runRules(subject(), rules).categoryId).toBe('courses-communes');
		expect(runRules(subject({ accountId: 'perso' }), rules).categoryId).toBe('courses');
	});

	it('gère OU, « l’un de », les montants et les regex', () => {
		const or = rule({
			conditionsOp: 'or',
			conditions: [
				{ field: 'imported_payee', op: 'matches', value: '^CB (LECLERC|CARREFOUR)' },
				{ field: 'account', op: 'oneOf', value: ['autre'] }
			],
			actions: [{ field: 'category', op: 'set', value: 'courses' }]
		});
		expect(runRules(subject(), [or]).categoryId).toBe('courses');

		const big = rule({
			conditions: [{ field: 'amount', op: 'lt', value: -10000 }],
			actions: [{ field: 'notes', op: 'set', value: 'grosse dépense' }]
		});
		expect(runRules(subject(), [big]).notes).toBeNull();
		expect(runRules(subject({ amount: -20000 }), [big]).notes).toBe('grosse dépense');
	});

	it('ignore une regex invalide et une règle sans condition', () => {
		const rules = [
			rule({
				conditions: [{ field: 'imported_payee', op: 'matches', value: '(' }],
				actions: [{ field: 'category', op: 'set', value: 'x' }]
			}),
			rule({ conditions: [], actions: [{ field: 'category', op: 'set', value: 'y' }] })
		];
		expect(runRules(subject(), rules).categoryId).toBeNull();
	});
});

describe('rankRules', () => {
	it('classe les règles de la plus générale à la plus précise, étape par étape', () => {
		const general = rule({
			conditions: [{ field: 'imported_payee', op: 'contains', value: 'a' }]
		});
		const precise = rule({ conditions: [{ field: 'payee', op: 'is', value: 'p' }] });
		const pre = rule({ stage: 'pre', conditions: [{ field: 'payee', op: 'is', value: 'p' }] });
		expect(rankRules([precise, general, pre]).map((r) => r.id)).toEqual([
			pre.id,
			general.id,
			precise.id
		]);
	});
});
