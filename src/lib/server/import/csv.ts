import type { IncomingTransaction } from '#lib/server/bank/types.ts';
import { parseAmount } from '#lib/money.ts';

export interface ImportResult {
	transactions: IncomingTransaction[];
	errors: { line: number; message: string }[];
}

/** Découpe un texte CSV en lignes et cellules (RFC 4180, séparateur au choix). */
export function splitCsv(text: string, delimiter: string): string[][] {
	return splitCsvRows(text, delimiter).map((row) => row.cells);
}

/** Comme splitCsv, en gardant le numéro de ligne du fichier où commence chaque enregistrement. */
function splitCsvRows(text: string, delimiter: string) {
	const rows: { cells: string[]; line: number }[] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	let line = 1;
	let rowLine = 1;

	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char === '"' && text[i + 1] === '"') {
				cell += '"';
				i++;
			} else if (char === '"') {
				quoted = false;
			} else {
				if (char === '\n') line++;
				cell += char;
			}
		} else if (char === '"') {
			quoted = true;
		} else if (char === delimiter) {
			row.push(cell);
			cell = '';
		} else if (char === '\n' || char === '\r') {
			if (char === '\r' && text[i + 1] === '\n') i++;
			row.push(cell);
			rows.push({ cells: row, line: rowLine });
			line++;
			rowLine = line;
			row = [];
			cell = '';
		} else {
			cell += char;
		}
	}
	if (cell !== '' || row.length > 0) {
		row.push(cell);
		rows.push({ cells: row, line: rowLine });
	}
	return rows.filter((r) => r.cells.some((c) => c.trim() !== ''));
}

const normalize = (header: string) =>
	header
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z]/g, ' ')
		.trim()
		.replace(/\s+/g, ' ');

const COLUMNS = {
	bookingDate: [
		'date',
		'date operation',
		'date d operation',
		'date de comptabilisation',
		'date comptable',
		'booking date'
	],
	valueDate: ['date valeur', 'date de valeur', 'value date'],
	label: ['libelle', 'libelle operation', 'libelle simplifie', 'description', 'label', 'intitule'],
	amount: ['montant', 'montant eur', 'montant en euros', 'amount'],
	debit: ['debit', 'debit eur', 'debit euros'],
	credit: ['credit', 'credit eur', 'credit euros']
} as const;

type Column = keyof typeof COLUMNS;

function findColumns(header: string[]) {
	const normalized = header.map(normalize);
	const index = {} as Partial<Record<Column, number>>;
	for (const column of Object.keys(COLUMNS) as Column[]) {
		const found = normalized.findIndex((h) => (COLUMNS[column] as readonly string[]).includes(h));
		if (found !== -1) index[column] = found;
	}
	const hasAmount = index.amount !== undefined || index.debit !== undefined;
	return index.bookingDate !== undefined && index.label !== undefined && hasAmount ? index : null;
}

/** Convertit JJ/MM/AAAA, JJ-MM-AAAA, JJ/MM/AA ou AAAA-MM-JJ en AAAA-MM-JJ. */
export function parseBankDate(input: string): string {
	const text = input.trim();
	let year: number, month: number, day: number;
	let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
	if (match) {
		[year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
	} else {
		match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text);
		if (!match) throw new Error(`Date illisible : « ${input} »`);
		[day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
		if (year < 100) year += 2000;
	}
	const date = new Date(Date.UTC(year, month - 1, day));
	if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
		throw new Error(`Date invalide : « ${input} »`);
	}
	return date.toISOString().slice(0, 10);
}

/**
 * Lit un export CSV bancaire. Détecte le séparateur et les colonnes à partir de l'en-tête,
 * en ignorant les éventuelles lignes d'information qui le précèdent.
 */
export function parseBankCsv(text: string, currency = 'EUR'): ImportResult {
	const firstLines = text.split(/\r?\n/).slice(0, 20).join('\n');
	const delimiter = [';', ',', '\t'].reduce((best, candidate) =>
		firstLines.split(candidate).length > firstLines.split(best).length ? candidate : best
	);
	const rows = splitCsvRows(text, delimiter);

	const headerRow = rows.findIndex((row) => findColumns(row.cells) !== null);
	if (headerRow === -1) {
		throw new Error(
			'En-tête introuvable : le fichier doit contenir au moins des colonnes Date, Libellé et Montant (ou Débit/Crédit).'
		);
	}
	const header = rows[headerRow].cells;
	const columns = findColumns(header)!;

	const result: ImportResult = { transactions: [], errors: [] };
	for (const { cells: row, line } of rows.slice(headerRow + 1)) {
		const cell = (column: Column) => {
			const index = columns[column];
			return index === undefined ? '' : (row[index] ?? '').trim();
		};
		try {
			let amount: number;
			if (columns.amount !== undefined) {
				amount = parseAmount(cell('amount'));
			} else {
				const debit = cell('debit');
				const credit = cell('credit');
				amount = debit ? -Math.abs(parseAmount(debit)) : parseAmount(credit);
			}
			const valueDate = cell('valueDate');
			result.transactions.push({
				bookingDate: parseBankDate(cell('bookingDate')),
				valueDate: valueDate ? parseBankDate(valueDate) : undefined,
				amount,
				currency,
				label: cell('label').replace(/\s+/g, ' '),
				raw: Object.fromEntries(header.map((name, index) => [name, row[index] ?? '']))
			});
		} catch (error) {
			result.errors.push({ line, message: (error as Error).message });
		}
	}
	return result;
}
