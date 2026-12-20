/**
 * Décode un fichier exporté par une banque : UTF-8 si possible, sinon Windows-1252
 * (encodage encore courant dans les exports CSV et OFX des banques françaises).
 */
export function decodeBankFile(bytes: Uint8Array): string {
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		text = new TextDecoder('windows-1252').decode(bytes);
	}
	return text.replace(/^\uFEFF/, '');
}
