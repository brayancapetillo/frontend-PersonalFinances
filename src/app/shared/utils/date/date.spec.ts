import { buildMonthPeriod, monthLabel, parseMonthKey, toInputDate } from './date'

describe('date utilities', () => {
	it('should cover the whole month, leap years included', () => {
		const { from, to, label } = buildMonthPeriod(new Date(2028, 1, 15))

		expect([toInputDate(from), toInputDate(to)]).toEqual(['2028-02-01', '2028-02-29'])
		expect(label).toBe('febrero de 2028')
	})

	it('should name the month the API sends, and not the one before', () => {
		expect(monthLabel(parseMonthKey('2026-12'))).toBe('dic')
	})
})
