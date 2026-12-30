// - Util's Imports
import { toInputDate } from './date'
import { nextMonthly, scheduleRule, toApiDay, upcomingRuns } from './schedule'

describe('schedule', () => {
	const today = (day: string): void => {
		jasmine.clock().mockDate(new Date(`${day}T20:30:00`))
	}
	const rule = (changes: Partial<scheduleRule>): scheduleRule => ({
		frequency: 'semimonthly',
		dayOfMonth: null,
		startDate: '2026-01-01',
		advanceWeekend: false,
		...changes
	})

	beforeEach(() => jasmine.clock().install())
	afterEach(() => jasmine.clock().uninstall())

	it('should move the dates of a card to the following month once they have passed', () => {
		const cases: [string, string, string][] = [
			['2026-12-28', '2026-12-27', '2026-12-28'],
			['2026-12-28', '2026-12-28', '2026-12-28'],
			['2026-12-28', '2026-12-29', '2027-01-28'],
			['2026-10-31', '2027-02-01', '2027-02-28'],
			['2026-10-31', '2027-03-01', '2027-03-31']
		]

		for (const [date, now, expected] of cases) {
			today(now)
			// The API keeps the day at midnight UTC, which in America is still the day before
			expect(toInputDate(nextMonthly(`${date}T00:00:00.000Z`) as Date))
				.withContext(`${date} on ${now}`)
				.toBe(expected)
		}
		expect(nextMonthly(undefined)).toBeUndefined()
		expect(nextMonthly(null)).toBeUndefined()
	})

	it('should send the day the user chose, whatever the hour', () => {
		expect(toApiDay(new Date(2026, 11, 10)).toISOString()).toBe('2026-12-10T00:00:00.000Z')
		expect(toApiDay(new Date(2026, 11, 10, 23, 59)).toISOString()).toBe('2026-12-10T00:00:00.000Z')
	})

	it('should know the days of a job, the same as the server', () => {
		today('2027-01-20')
		expect(upcomingRuns(rule({}), 3)).toEqual(['2027-01-31', '2027-02-15', '2027-02-28'])
		// 2027-01-31 is a Sunday
		expect(upcomingRuns(rule({ advanceWeekend: true }), 1)).toEqual(['2027-01-29'])
		expect(upcomingRuns(rule({ frequency: 'monthly', dayOfMonth: 31 }), 2)).toEqual(['2027-01-31', '2027-02-28'])
		expect(upcomingRuns(rule({ frequency: 'biweekly', startDate: '2027-01-06' }), 2)).toEqual(['2027-01-20', '2027-02-03'])
		expect(upcomingRuns(rule({ frequency: 'weekly', startDate: '2027-02-01' }), 1)).toEqual(['2027-02-01'])
	})
})
