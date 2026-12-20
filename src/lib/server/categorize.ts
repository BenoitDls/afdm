export interface RuleInput {
	categoryId: string;
	pattern: string;
	match: 'contains' | 'regex';
	minAmount: number | null;
	maxAmount: number | null;
	accountId: string | null;
	priority: number;
}

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();

function matches(rule: RuleInput, label: string): boolean {
	if (rule.match === 'contains') return fold(label).includes(fold(rule.pattern));
	try {
		return (
			new RegExp(rule.pattern, 'i').test(label) || new RegExp(rule.pattern, 'i').test(fold(label))
		);
	} catch {
		return false;
	}
}

/** Renvoie la catégorie de la première règle applicable (priorité croissante), ou null. */
export function categorize(
	transaction: { label: string; amount: number; accountId: string },
	rules: RuleInput[]
): string | null {
	const sorted = [...rules].sort((a, b) => a.priority - b.priority);
	for (const rule of sorted) {
		if (rule.accountId && rule.accountId !== transaction.accountId) continue;
		if (rule.minAmount !== null && transaction.amount < rule.minAmount) continue;
		if (rule.maxAmount !== null && transaction.amount > rule.maxAmount) continue;
		if (matches(rule, transaction.label)) return rule.categoryId;
	}
	return null;
}
