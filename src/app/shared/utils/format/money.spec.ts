import { formatMoney, roundMoney } from './money'

describe('money utilities', () => {
	it('should write the amounts like the currency pipe', () => {
		expect(formatMoney(11980)).toBe('$11,980.00')
		expect(formatMoney(-1234.5)).toBe('-$1,234.50')
		expect(formatMoney(1234.5, 0)).toBe('$1,235')
	})

	it('should leave no noise when adding decimals', () => {
		expect(roundMoney(0.1 + 0.2)).toBe(0.3)
	})
})
