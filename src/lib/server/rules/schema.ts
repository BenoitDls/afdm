import { z } from 'zod';
import { FIELD_OPS } from '#lib/rules/types.ts';

const condition = z
	.object({
		field: z.enum(['imported_payee', 'payee', 'account', 'amount', 'notes', 'category']),
		op: z.enum([
			'is',
			'isNot',
			'contains',
			'doesNotContain',
			'oneOf',
			'notOneOf',
			'matches',
			'gt',
			'gte',
			'lt',
			'lte'
		]),
		value: z.union([z.string(), z.number(), z.array(z.string()), z.null()])
	})
	.refine((c) => FIELD_OPS[c.field].includes(c.op), {
		message: 'Opérateur non disponible pour ce champ'
	})
	.refine((c) => (c.op === 'oneOf' || c.op === 'notOneOf' ? Array.isArray(c.value) : true), {
		message: '« L’un de » attend une liste'
	})
	.refine(
		(c) => {
			if (c.op !== 'matches') return true;
			try {
				new RegExp(String(c.value));
				return true;
			} catch {
				return false;
			}
		},
		{ message: 'Expression régulière invalide' }
	)
	.refine((c) => (c.field === 'amount' ? typeof c.value === 'number' : c.value !== ''), {
		message: 'Valeur manquante'
	});

const action = z.object({
	field: z.enum(['payee', 'category', 'notes']),
	op: z.literal('set'),
	value: z.string().nullable()
});

export const ruleInput = z.object({
	stage: z.enum(['pre', 'default', 'post']),
	conditionsOp: z.enum(['and', 'or']),
	conditions: z.array(condition).min(1, 'Ajoutez au moins une condition'),
	actions: z.array(action).min(1, 'Ajoutez au moins une action')
});
