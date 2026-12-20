import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptJson, encryptJson } from './crypto';

const key = randomBytes(32).toString('base64');

describe('chiffrement des jetons', () => {
	it('chiffre puis déchiffre un objet', () => {
		const secret = { accessToken: 'abc', expires: 3600 };
		const encrypted = encryptJson(secret, key);
		expect(encrypted).not.toContain('abc');
		expect(decryptJson(encrypted, key)).toEqual(secret);
	});

	it('produit un résultat différent à chaque fois', () => {
		expect(encryptJson({ a: 1 }, key)).not.toBe(encryptJson({ a: 1 }, key));
	});

	it('refuse un texte modifié ou une mauvaise clé', () => {
		const encrypted = encryptJson({ a: 1 }, key);
		const tampered = encrypted.slice(0, -4) + (encrypted.endsWith('AAAA') ? 'BBBB' : 'AAAA');
		expect(() => decryptJson(tampered, key)).toThrow();
		expect(() => decryptJson(encrypted, randomBytes(32).toString('base64'))).toThrow();
	});
});
