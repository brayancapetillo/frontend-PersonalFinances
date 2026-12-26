import { DateFormatPipe } from './date-format.pipe'

describe('DateFormatPipe', () => {
	const pipe: DateFormatPipe = new DateFormatPipe()
	const date: Date = new Date(2026, 11, 5, 9, 7, 3)

	it('should write a date in the language of the application, with its time or without it', () => {
		expect(pipe.transform(date, 'date')).toBe('5 dic 2026')
		expect(pipe.transform(date)).toMatch(/^5 dic 2026, 9:07/)
	})
})
