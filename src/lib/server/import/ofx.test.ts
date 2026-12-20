import { describe, expect, it } from 'vitest';
import { parseOfx } from './ofx';

const sgml = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>EUR
<BANKACCTFROM><BANKID>30003<ACCTID>00012345678<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20260101
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260102
<DTUSER>20260101120000.000[+1:CET]
<TRNAMT>-45.20
<FITID>ABC123
<NAME>CB CARREFOUR
<MEMO>FACTURE CARTE DU 01/01
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260105
<TRNAMT>2500,00
<FITID>ABC124
<NAME>VIR SALAIRE &amp; PRIME
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1234.56<DTASOF>20260131</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

describe('parseOfx', () => {
	it('lit les opérations d’un relevé OFX 1.x (SGML sans balises fermantes)', () => {
		const { transactions, errors, balance } = parseOfx(sgml);
		expect(errors).toEqual([]);
		expect(balance).toBe(123456);
		expect(transactions).toEqual([
			expect.objectContaining({
				externalId: 'ABC123',
				bookingDate: '2026-01-02',
				amount: -4520,
				currency: 'EUR',
				label: 'CB CARREFOUR FACTURE CARTE DU 01/01'
			}),
			expect.objectContaining({
				externalId: 'ABC124',
				amount: 250000,
				label: 'VIR SALAIRE & PRIME'
			})
		]);
	});

	it('lit aussi le format OFX 2 (XML)', () => {
		const xml = `<?xml version="1.0"?><OFX><CURDEF>EUR</CURDEF><STMTTRN><DTPOSTED>20260301000000</DTPOSTED><TRNAMT>-10.00</TRNAMT><FITID>X1</FITID><NAME>PEAGE</NAME></STMTTRN></OFX>`;
		expect(parseOfx(xml).transactions).toEqual([
			expect.objectContaining({ externalId: 'X1', bookingDate: '2026-03-01', amount: -1000 })
		]);
	});

	it('refuse un fichier sans opérations OFX', () => {
		expect(() => parseOfx('bonjour')).toThrow(/OFX/);
	});
});
