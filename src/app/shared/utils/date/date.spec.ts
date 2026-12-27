import { buildMonthPeriod, fromInputDate, monthLabel, parseMonthKey, toInputDate } from './date'

describe('date utilities', () => {
	it('should cover the whole month, leap years included', () => {
		const { from, to, label } = buildMonthPeriod(new Date(2028, 1, 15))

		expect([toInputDate(from), toInputDate(to)]).toEqual(['2028-02-01', '2028-02-29'])
		expect(label).toBe('febrero de 2028')
	})

	it('should name the month the API sends, and not the one before', () => {
		expect(monthLabel(parseMonthKey('2026-12'))).toBe('dic')
	})

	it('should keep the day that was chosen, with the current time only for today', () => {
		const past: Date = fromInputDate('2026-12-01')
		const now: Date = fromInputDate(toInputDate(new Date()))

		expect([toInputDate(past), past.getHours()]).toEqual(['2026-12-01', 12])
		expect(Math.abs(now.getTime() - Date.now())).toBeLessThan(1000)
	})
})
