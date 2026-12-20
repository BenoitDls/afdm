/**
 * Convertit un montant écrit à la française ou à l'anglaise en centimes.
 * Accepte « 1 234,56 », « 1.234,56 », « 1234.56 », « -12,3 € », « (45,00) ».
 */
export function parseAmount(input: string): number {
	let text = input.trim().replace(/[€\s\u00a0\u202f]|EUR/g, '');
	let sign = 1;
	if (/^\(.*\)$/.test(text)) {
		sign = -1;
		text = text.slice(1, -1);
	}
	if (text.startsWith('-')) {
		sign *= -1;
		text = text.slice(1);
	} else if (text.startsWith('+')) {
		text = text.slice(1);
	}

	const lastComma = text.lastIndexOf(',');
	const lastDot = text.lastIndexOf('.');
	const decimalSeparator = lastComma > lastDot ? ',' : lastDot > -1 ? '.' : null;
	if (decimalSeparator) {
		const thousandsSeparator = decimalSeparator === ',' ? '.' : ',';
		text = text.split(thousandsSeparator).join('').replace(decimalSeparator, '.');
	}

	if (!/^\d+(\.\d+)?$/.test(text)) {
		throw new Error(`Montant illisible : « ${input} »`);
	}
	return sign * Math.round(Number(text) * 100);
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

export function formatEuros(cents: number, currency = 'EUR'): string {
	const formatter =
		currency === 'EUR' ? euros : new Intl.NumberFormat('fr-FR', { style: 'currency', currency });
	return formatter.format(cents / 100);
}

/** Formate une date ISO (AAAA-MM-JJ) en JJ/MM/AAAA. */
export function formatDate(isoDate: string): string {
	const [year, month, day] = isoDate.slice(0, 10).split('-');
	return `${day}/${month}/${year}`;
}
