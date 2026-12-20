import { describe, expect, it } from 'vitest';
import { safeNext } from './redirect';

describe('safeNext', () => {
	it('garde un chemin interne', () => {
		expect(safeNext('/transactions?q=edf')).toBe('/transactions?q=edf');
	});
	it.each([null, '', 'https://evil.test', '//evil.test', '/\\evil.test'])('refuse %s', (next) => {
		expect(safeNext(next)).toBe('/');
	});
});
