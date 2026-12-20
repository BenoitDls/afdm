/**
 * Déduit un nom de tiers lisible d'un libellé bancaire français :
 * « CB CARREFOUR MARKET 02/01 » → « Carrefour Market ».
 * C'est un premier jet : les règles de renommage (étape « pre ») corrigent le reste.
 */

const PREFIXES = [
	/^PAIEMENT PAR CARTE\b/,
	/^PAIEMENT CB\b/,
	/^ACHAT CB\b/,
	/^CARTE\b/,
	/^CB\*?\d*\b/,
	/^PRLV( SEPA)?\b/,
	/^PRELEVEMENT( SEPA)?\b/,
	/^VIR(EMENT)?( SEPA| INST(ANTANE)?)?( RECU| EMIS)?( DE| A)?\b/,
	/^X\d{4}\b/,
	/^\d{2}\/\d{2}(\/\d{2,4})?\b/
];

/** Tout ce qui suit ces marqueurs est une référence technique. */
const REFERENCE_MARKERS = /\b(ECH|ID EMETTEUR|MDT|REF|RUM|NUM|LIB|DATE|FACT)\b.*$/;

const SMALL_WORDS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'à']);
const KEEP_UPPER = new Set(['SAS', 'SARL', 'SA', 'EURL', 'SCI', 'SNC', 'DAB', 'GAB']);

function formatWord(word: string, index: number): string {
	const lower = word.toLowerCase();
	if (KEEP_UPPER.has(word)) return word;
	if (index > 0 && SMALL_WORDS.has(lower)) return lower;
	// Sigles : courts ou sans voyelle (EDF, SNCF)
	if (/^[A-Z]{2,4}$/.test(word) && (word.length <= 3 || !/[AEIOUY]/.test(word))) return word;
	return lower.replace(
		/(^|[*'’-])(\p{L})/gu,
		(_, sep: string, letter: string) => sep + letter.toUpperCase()
	);
}

export function payeeNameFromLabel(label: string): string {
	let text = label.toUpperCase().replace(/\s+/g, ' ').trim();

	if (/^RETRAIT\b/.test(text)) return 'Retrait d’espèces';

	let changed = true;
	while (changed) {
		changed = false;
		for (const prefix of PREFIXES) {
			const next = text.replace(prefix, '').trim();
			if (next !== text && next !== '') {
				text = next;
				changed = true;
			}
		}
	}

	text = text
		.replace(REFERENCE_MARKERS, '')
		.replace(/\b\d{2}\/\d{2}(\/\d{2,4})?\b/g, '')
		.replace(/\bX{0,4}\d{4,}\b/g, '')
		.replace(/\s+/g, ' ')
		.trim();

	if (!text) return 'Inconnu';
	return text.split(' ').map(formatWord).join(' ');
}
