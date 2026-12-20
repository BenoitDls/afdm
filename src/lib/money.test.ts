import { describe, expect, it } from 'vitest';
import { formatEuros, parseAmount } from './money';

describe('parseAmount', () => {
	it.each([
		['12,34', 1234],
		['-12,34', -1234],
		['1 234,56', 123456],
		['1\u00a0234,56', 123456],
		['1.234,56', 123456],
		['1234.56', 123456],
		['-0.5', -50],
		['+3', 300],
		['12,3 €', 1230],
		['(45,00)', -4500]
	])('convertit %s en %i centimes', (input, expected) => {
		expect(parseAmount(input)).toBe(expected);
	});

	it('refuse une valeur illisible', () => {
		expect(() => parseAmount('abc')).toThrow();
		expect(() => parseAmount('')).toThrow();
	});
});

describe('formatEuros', () => {
	it('formate en euros à la française', () => {
		expect(formatEuros(123456).replace(/\s/g, ' ')).toBe('1 234,56 €');
		expect(formatEuros(-50).replace(/\s/g, ' ')).toBe('-0,50 €');
	});
});
