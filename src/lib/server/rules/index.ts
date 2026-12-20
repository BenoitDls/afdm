import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.ts';
import { payee, rule, transaction } from '#lib/server/db/schema.ts';
import { runRules } from './engine';
import { payeeNameFromLabel } from './payee-name';
import type { RuleCondition, RuleDefinition, RuleSubject } from '#lib/rules/types.ts';

type Executor = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>;

export async function loadRules(db: Executor): Promise<RuleDefinition[]> {
	return db
		.select({
			id: rule.id,
			stage: rule.stage,
			conditionsOp: rule.conditionsOp,
			conditions: rule.conditions,
			actions: rule.actions
		})
		.from(rule);
}

/** Annuaire des tiers par nom (insensible à la casse), qui crée les tiers manquants à la demande. */
export async function payeeDirectory(db: Executor) {
	const byName = new Map<string, string>();
	for (const row of await db.select().from(payee)) byName.set(row.name.toLowerCase(), row.id);

	return {
		find: (name: string) => byName.get(name.toLowerCase()) ?? null,
		async findOrCreate(name: string) {
			const existing = byName.get(name.toLowerCase());
			if (existing) return existing;
			// En cas de création simultanée par un autre processus, on relit le tiers existant.
			const [created] = await db
				.insert(payee)
				.values({ name })
				.onConflictDoNothing()
				.returning({ id: payee.id });
			const id =
				created?.id ??
				(
					await db
						.select({ id: payee.id })
						.from(payee)
						.where(sql`lower(${payee.name}) = lower(${name})`)
				)[0].id;
			byName.set(name.toLowerCase(), id);
			return id;
		}
	};
}

export type PayeeDirectory = Awaited<ReturnType<typeof payeeDirectory>>;

/**
 * Détermine le tiers et la catégorie d'une opération : nom de tiers déduit du libellé,
 * puis règles. Un tiers est créé si aucune règle n'en a choisi un.
 */
export async function classify(
	input: Omit<RuleSubject, 'payeeId'> & { payeeId?: string | null },
	rules: RuleDefinition[],
	payees: PayeeDirectory
): Promise<RuleSubject> {
	const guessedName = payeeNameFromLabel(input.importedPayee);
	const subject: RuleSubject = {
		...input,
		payeeId: input.payeeId ?? payees.find(guessedName)
	};
	const result = runRules(subject, rules);
	if (!result.payeeId) result.payeeId = await payees.findOrCreate(guessedName);
	return result;
}

/**
 * Réapplique les règles aux opérations existantes. Les catégories choisies à la main
 * sont conservées.
 */
export async function reapplyRules(db: Database): Promise<number> {
	const rules = await loadRules(db);
	const payees = await payeeDirectory(db);
	const rows = await db.select().from(transaction);
	let changed = 0;
	for (const row of rows) {
		const manual = row.categorySource === 'manual';
		const result = await classify(
			{
				importedPayee: row.label,
				accountId: row.accountId,
				amount: row.amount,
				notes: row.note,
				categoryId: manual ? row.categoryId : null
			},
			rules,
			payees
		);
		const categoryId = manual ? row.categoryId : result.categoryId;
		if (
			result.payeeId !== row.payeeId ||
			categoryId !== row.categoryId ||
			result.notes !== row.note
		) {
			await db
				.update(transaction)
				.set({
					payeeId: result.payeeId,
					categoryId,
					categorySource: manual ? 'manual' : categoryId ? 'rule' : null,
					note: result.notes
				})
				.where(eq(transaction.id, row.id));
			changed++;
		}
	}
	return changed;
}

/** Règle d'apprentissage « tiers = X → catégorie = Y », comme dans Actual. */
const isLearnedCategoryRule = (r: RuleDefinition, payeeId: string) =>
	r.stage === 'default' &&
	r.conditions.length === 1 &&
	r.conditions[0].field === 'payee' &&
	r.conditions[0].op === 'is' &&
	r.conditions[0].value === payeeId &&
	r.actions.length === 1 &&
	r.actions[0].field === 'category';

/**
 * Après une catégorisation manuelle : crée ou met à jour la règle « ce tiers → cette catégorie »
 * et l'applique aux autres opérations de ce tiers qui ne sont pas encore catégorisées.
 * Renvoie le nombre d'opérations catégorisées en plus.
 */
export async function learnCategory(db: Database, payeeId: string, categoryId: string) {
	return db.transaction(async (tx) => {
		const existing = (await loadRules(tx)).find((r) => isLearnedCategoryRule(r, payeeId));
		const actions = [{ field: 'category' as const, op: 'set' as const, value: categoryId }];
		if (existing) {
			await tx.update(rule).set({ actions, updatedAt: new Date() }).where(eq(rule.id, existing.id));
		} else {
			await tx.insert(rule).values({
				stage: 'default',
				conditionsOp: 'and',
				conditions: [{ field: 'payee', op: 'is', value: payeeId }],
				actions
			});
		}
		const updated = await tx
			.update(transaction)
			.set({ categoryId, categorySource: 'rule' })
			.where(and(eq(transaction.payeeId, payeeId), isNull(transaction.categoryId)))
			.returning({ id: transaction.id });
		return updated.length;
	});
}

const replaceId = (value: RuleCondition['value'], from: string, to: string) =>
	Array.isArray(value) ? value.map((v) => (v === from ? to : v)) : value === from ? to : value;

/**
 * Renomme un tiers. Si un autre tiers porte déjà ce nom, les deux sont fusionnés.
 * Une règle de renommage (étape « pre ») est créée pour que les prochains imports
 * du même libellé arrivent directement sous le nouveau nom.
 */
export async function renamePayee(db: Database, payeeId: string, newName: string) {
	await db.transaction(async (tx) => {
		const [current] = await tx.select().from(payee).where(eq(payee.id, payeeId));
		if (!current || current.name === newName) return;

		const [target] = await tx
			.select()
			.from(payee)
			.where(and(sql`lower(${payee.name}) = lower(${newName})`, ne(payee.id, payeeId)));

		let finalId = payeeId;
		if (target) {
			finalId = target.id;
			await tx
				.update(transaction)
				.set({ payeeId: target.id })
				.where(eq(transaction.payeeId, payeeId));
			for (const r of await loadRules(tx)) {
				const conditions = r.conditions.map((c) =>
					c.field === 'payee' ? { ...c, value: replaceId(c.value, payeeId, target.id) } : c
				);
				const actions = r.actions.map((a) =>
					a.field === 'payee' && a.value === payeeId ? { ...a, value: target.id } : a
				);
				if (JSON.stringify([conditions, actions]) !== JSON.stringify([r.conditions, r.actions])) {
					await tx
						.update(rule)
						.set({ conditions, actions, updatedAt: new Date() })
						.where(eq(rule.id, r.id));
				}
			}
			await tx.delete(payee).where(eq(payee.id, payeeId));
		} else {
			await tx.update(payee).set({ name: newName }).where(eq(payee.id, payeeId));
		}

		// Les prochains libellés contenant l'ancien nom iront vers le nouveau tiers.
		await tx.insert(rule).values({
			stage: 'pre',
			conditionsOp: 'and',
			conditions: [{ field: 'imported_payee', op: 'contains', value: current.name }],
			actions: [{ field: 'payee', op: 'set', value: finalId }]
		});
	});
}

/** Supprime les tiers qui ne sont plus utilisés par aucune opération ni règle. */
export async function deleteUnusedPayees(db: Database) {
	const used = new Set<string>();
	for (const r of await loadRules(db)) {
		for (const c of r.conditions)
			if (c.field === 'payee') [c.value].flat().forEach((v) => v && used.add(String(v)));
		for (const a of r.actions) if (a.field === 'payee' && a.value) used.add(a.value);
	}
	const unused = await db
		.select({ id: payee.id })
		.from(payee)
		.leftJoin(transaction, eq(transaction.payeeId, payee.id))
		.where(isNull(transaction.id));
	const ids = unused.map((u) => u.id).filter((id) => !used.has(id));
	if (ids.length) await db.delete(payee).where(inArray(payee.id, ids));
	return ids.length;
}
