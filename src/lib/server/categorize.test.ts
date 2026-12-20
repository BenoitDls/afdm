import { describe, expect, it } from 'vitest';
import { categorize, type RuleInput } from './categorize';

const rule = (overrides: Partial<RuleInput>): RuleInput => ({
	categoryId: 'courses',
	pattern: 'carrefour',
	match: 'contains',
	minAmount: null,
	maxAmount: null,
	accountId: null,
	priority: 100,
	...overrides
});

const tx = { label: 'CB CARREFOUR MARKET 02/01', amount: -4520, accountId: 'compte-joint' };

describe('categorize', () => {
	it('trouve une règle « contient » sans tenir compte de la casse ni des accents', () => {
		expect(categorize(tx, [rule({})])).toBe('courses');
		expect(
			categorize({ ...tx, label: 'Prélèvement EDF' }, [
				rule({ pattern: 'prelevement edf', categoryId: 'energie' })
			])
		).toBe('energie');
	});

	it('gère les expressions régulières', () => {
		expect(categorize(tx, [rule({ match: 'regex', pattern: '^CB (CARREFOUR|LECLERC)' })])).toBe(
			'courses'
		);
	});

	it('ignore une expression régulière invalide au lieu de planter', () => {
		expect(categorize(tx, [rule({ match: 'regex', pattern: '(' })])).toBeNull();
	});

	it('respecte les bornes de montant et le compte', () => {
		expect(categorize(tx, [rule({ maxAmount: -10000 })])).toBeNull();
		expect(categorize(tx, [rule({ minAmount: -5000, maxAmount: 0 })])).toBe('courses');
		expect(categorize(tx, [rule({ accountId: 'autre-compte' })])).toBeNull();
	});

	it('applique la règle de plus petite priorité en premier', () => {
		const rules = [
			rule({ categoryId: 'general', priority: 100 }),
			rule({ categoryId: 'specifique', priority: 10 })
		];
		expect(categorize(tx, rules)).toBe('specifique');
	});
});
