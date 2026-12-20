import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';

/** Chiffre un objet en AES-256-GCM. Résultat : « v1.iv.tag.données », en base64url. */
export function encryptJson(value: unknown, base64Key: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', Buffer.from(base64Key, 'base64'), iv);
	const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
	return [VERSION, iv, cipher.getAuthTag(), data]
		.map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
		.join('.');
}

export function decryptJson<T = unknown>(payload: string, base64Key: string): T {
	const [version, iv, tag, data] = payload.split('.');
	if (version !== VERSION || !iv || !tag || !data) throw new Error('Format chiffré inconnu');
	const decipher = createDecipheriv(
		'aes-256-gcm',
		Buffer.from(base64Key, 'base64'),
		Buffer.from(iv, 'base64url')
	);
	decipher.setAuthTag(Buffer.from(tag, 'base64url'));
	const text = Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]);
	return JSON.parse(text.toString('utf8')) as T;
}
