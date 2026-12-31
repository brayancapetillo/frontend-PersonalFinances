import { ComponentFixture, TestBed } from '@angular/core/testing'

import { MonthStripComponent } from './month-strip.component'
import { buildMonthPeriod } from '@shared/utils/date/date'

describe('MonthStripComponent', () => {
	let fixture: ComponentFixture<MonthStripComponent>
	const show = (date: Date): MonthStripComponent => {
		fixture.componentRef.setInput('period', buildMonthPeriod(date))
		fixture.detectChanges()

		return fixture.componentInstance
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [MonthStripComponent] })
		fixture = TestBed.createComponent(MonthStripComponent)
	})

	it('should end in the month of today, never after', () => {
		const today: Date = new Date()
		const { months } = show(today)

		expect(months.length).toBe(6)
		expect([months[5].from.getFullYear(), months[5].from.getMonth()]).toEqual([today.getFullYear(), today.getMonth()])
	})

	it('should keep some months after an old one', () => {
		const { months } = show(new Date(2025, 5, 1))

		expect(months.map(({ from }) => from.getMonth())).toEqual([2, 3, 4, 5, 6, 7])
	})
})
