import { describe, expect, it } from 'vitest';
import { payeeNameFromLabel } from './payee-name';

describe('payeeNameFromLabel', () => {
	it.each([
		['CB CARREFOUR MARKET 02/01', 'Carrefour Market'],
		['CB CARREFOUR MARKET FACT 020126', 'Carrefour Market'],
		['PAIEMENT PAR CARTE X1234 CARREFOUR 02/01', 'Carrefour'],
		['CARTE X4974 02/01 BOULANGERIE DU COIN', 'Boulangerie du Coin'],
		['CB*1234 SNCF CONNECT', 'SNCF Connect'],
		[
			'PRLV SEPA EDF CLIENTS PARTICULIERS ECH/050126 ID EMETTEUR/FR12ZZZ MDT/123',
			'EDF Clients Particuliers'
		],
		['PRLV SEPA FREE MOBILE', 'Free Mobile'],
		['VIR SEPA SALAIRE ACME SAS', 'Salaire Acme SAS'],
		['VIR INST M. JEAN DUPONT REF/ABC', 'M. Jean Dupont'],
		['RETRAIT DAB 02/01 PARIS 15', 'Retrait d’espèces'],
		['PAYPAL *AMAZON', 'Paypal *Amazon'],
		['  ', 'Inconnu']
	])('%s → %s', (label, expected) => {
		expect(payeeNameFromLabel(label)).toBe(expected);
	});
});
