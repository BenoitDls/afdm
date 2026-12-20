import { describe, expect, it } from 'vitest';
import { parseBankCsv, splitCsv } from './csv';

describe('splitCsv', () => {
	it('gère les guillemets, séparateurs et retours à la ligne échappés', () => {
		expect(splitCsv('a;"b;c";"d ""e"""\r\n1;2;"3\n4"\n', ';')).toEqual([
			['a', 'b;c', 'd "e"'],
			['1', '2', '3\n4']
		]);
	});
});

describe('parseBankCsv', () => {
	it('lit un export avec une colonne Montant, séparateur « ; » et dates JJ/MM/AAAA', () => {
		const csv = [
			'Date opération;Date valeur;Libellé;Montant',
			'02/01/2026;03/01/2026;CB CARREFOUR MARKET;-45,20',
			'05/01/2026;05/01/2026;VIR SALAIRE ACME;2 500,00',
			''
		].join('\n');

		const result = parseBankCsv(csv);

		expect(result.errors).toEqual([]);
		expect(result.transactions).toEqual([
			expect.objectContaining({
				bookingDate: '2026-01-02',
				valueDate: '2026-01-03',
				label: 'CB CARREFOUR MARKET',
				amount: -4520,
				currency: 'EUR'
			}),
			expect.objectContaining({ bookingDate: '2026-01-05', amount: 250000 })
		]);
	});

	it('lit un export avec colonnes Débit et Crédit séparées', () => {
		const csv = [
			'Date,Libelle,Debit,Credit',
			'2026-02-01,LOYER,"650,00",',
			'2026-02-03,REMBOURSEMENT,,"12,50"'
		].join('\n');

		const { transactions, errors } = parseBankCsv(csv);

		expect(errors).toEqual([]);
		expect(transactions.map((t) => t.amount)).toEqual([-65000, 1250]);
	});

	it('accepte un débit déjà négatif sans inverser le signe', () => {
		const csv = ['Date;Libellé;Débit;Crédit', '01/03/2026;EDF;-80,00;'].join('\n');
		expect(parseBankCsv(csv).transactions[0].amount).toBe(-8000);
	});

	it('ignore les lignes de préambule avant l’en-tête', () => {
		const csv = [
			'Compte courant n° XXXX1234',
			'Solde au 31/03/2026;1 000,00',
			'',
			'Date;Libellé;Montant',
			'31/03/2026;FRAIS;-2,00'
		].join('\n');
		expect(parseBankCsv(csv).transactions).toHaveLength(1);
	});

	it('signale les lignes illisibles sans bloquer les autres', () => {
		const csv = ['Date;Libellé;Montant', '99/99/2026;X;-1,00', '01/01/2026;Y;-2,00'].join('\n');
		const result = parseBankCsv(csv);
		expect(result.transactions).toHaveLength(1);
		expect(result.errors).toEqual([expect.objectContaining({ line: 2 })]);
	});

	it('échoue clairement si aucune colonne reconnue', () => {
		expect(() => parseBankCsv('foo;bar\n1;2')).toThrow(/en-tête/i);
	});
});
