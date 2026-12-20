import { parseAmount } from '#lib/money.ts';
import type { ImportResult } from './csv';

const decodeEntities = (text: string) =>
	text
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&');

/** Valeur d'un élément feuille, en OFX 1 (SGML, sans balise fermante) comme en OFX 2 (XML). */
function field(block: string, tag: string): string | undefined {
	const match = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block);
	const value = match?.[1].trim();
	return value ? decodeEntities(value) : undefined;
}

function ofxDate(value: string): string {
	const match = /^(\d{4})(\d{2})(\d{2})/.exec(value);
	if (!match) throw new Error(`Date OFX illisible : « ${value} »`);
	return `${match[1]}-${match[2]}-${match[3]}`;
}

/** Lit un relevé OFX (formats 1.x SGML et 2.x XML). */
export function parseOfx(text: string): ImportResult & { balance?: number } {
	const blocks = text.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi);
	if (!blocks)
		throw new Error('Aucune opération trouvée : ce fichier ne semble pas être un relevé OFX.');

	const currency = field(text, 'CURDEF') ?? 'EUR';
	const result: ImportResult & { balance?: number } = { transactions: [], errors: [] };

	blocks.forEach((block, index) => {
		try {
			const name = field(block, 'NAME');
			const memo = field(block, 'MEMO');
			const label = [name, memo && memo !== name ? memo : undefined].filter(Boolean).join(' ');
			const posted = field(block, 'DTPOSTED');
			const amount = field(block, 'TRNAMT');
			if (!posted || !amount) throw new Error('Date ou montant manquant');
			result.transactions.push({
				externalId: field(block, 'FITID'),
				bookingDate: ofxDate(posted),
				valueDate: field(block, 'DTUSER') ? ofxDate(field(block, 'DTUSER')!) : undefined,
				amount: parseAmount(amount),
				currency,
				label: label || '(sans libellé)',
				raw: { ofx: block.trim() }
			});
		} catch (error) {
			result.errors.push({ line: index + 1, message: (error as Error).message });
		}
	});

	const ledger = /<LEDGERBAL>[\s\S]*?(?=<\/LEDGERBAL>|<AVAILBAL>|<\/STMTRS>)/i.exec(text)?.[0];
	const balance = ledger ? field(ledger, 'BALAMT') : undefined;
	if (balance) result.balance = parseAmount(balance);
	return result;
}
