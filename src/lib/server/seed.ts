import { count } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.ts';
import { category } from '#lib/server/db/schema.ts';

type Kind = 'expense' | 'income' | 'transfer';

const DEFAULT_CATEGORIES: { name: string; kind: Kind; color: string; children: string[] }[] = [
	{
		name: 'Logement',
		kind: 'expense',
		color: '#6366f1',
		children: ['Loyer', 'Énergie', 'Assurance habitation', 'Travaux']
	},
	{
		name: 'Alimentation',
		kind: 'expense',
		color: '#22c55e',
		children: ['Courses', 'Restaurants', 'Boulangerie']
	},
	{
		name: 'Transport',
		kind: 'expense',
		color: '#f59e0b',
		children: ['Carburant', 'Transports en commun', 'Train', 'Entretien véhicule']
	},
	{
		name: 'Abonnements',
		kind: 'expense',
		color: '#ec4899',
		children: ['Téléphone et internet', 'Streaming', 'Logiciels']
	},
	{
		name: 'Santé',
		kind: 'expense',
		color: '#ef4444',
		children: ['Pharmacie', 'Médecin', 'Mutuelle']
	},
	{ name: 'Loisirs', kind: 'expense', color: '#14b8a6', children: ['Sorties', 'Voyages', 'Sport'] },
	{
		name: 'Achats',
		kind: 'expense',
		color: '#8b5cf6',
		children: ['Vêtements', 'Maison', 'High-tech', 'Cadeaux']
	},
	{
		name: 'Impôts et frais',
		kind: 'expense',
		color: '#64748b',
		children: ['Impôts', 'Frais bancaires']
	},
	{
		name: 'Revenus',
		kind: 'income',
		color: '#16a34a',
		children: ['Salaire', 'Remboursements', 'Autres revenus']
	},
	{ name: 'Virements internes', kind: 'transfer', color: '#94a3b8', children: ['Épargne'] }
];

/** Crée les catégories par défaut si la base n'en contient aucune. */
export async function seedDefaultCategories(db: Database) {
	const [{ total }] = await db.select({ total: count() }).from(category);
	if (total > 0) return;
	await db.transaction(async (tx) => {
		for (const parent of DEFAULT_CATEGORIES) {
			const [created] = await tx
				.insert(category)
				.values({ name: parent.name, kind: parent.kind, color: parent.color })
				.returning({ id: category.id });
			await tx
				.insert(category)
				.values(parent.children.map((name) => ({ name, kind: parent.kind, parentId: created.id })));
		}
	});
}
