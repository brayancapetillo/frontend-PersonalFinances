// - Angular Imports
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing'

// - Component's Imports
import { FullCalendarComponent } from './full-calendar.component'

describe('FullCalendarComponent', () => {
	let component: FullCalendarComponent
	let fixture: ComponentFixture<FullCalendarComponent>
	let clicks: string[]

	const day: Date = new Date(2026, 11, 24)
	/** Clicks on a day the way FullCalendar tells it. */
	const click = (date: Date): void => component.calendarOptions.dateClick?.({ date } as never)

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [FullCalendarComponent] })
		fixture = TestBed.createComponent(FullCalendarComponent)
		component = fixture.componentInstance
		component.initialDate = day
		fixture.detectChanges()
		clicks = []
		component.dayClick.subscribe((date: Date) => clicks.push(`uno ${date.getDate()}`))
		component.dayDoubleClick.subscribe((date: Date) => clicks.push(`dos ${date.getDate()}`))
	})

	it('should tell one click from two on the same day', fakeAsync(() => {
		click(day)
		tick(1000)
		click(day)
		tick(100)
		click(day)
		tick(1000)

		expect(clicks).toEqual(['uno 24', 'dos 24'])
	}))

	it('should not take two days for a double click', fakeAsync(() => {
		click(day)
		click(new Date(2026, 11, 25))
		tick(1000)

		expect(clicks).toEqual(['uno 25'])
	}))

	it('should draw a dot for each category, and count the ones that do not fit', () => {
		const marks = Array.from({ length: 6 }, (_, index) => ({ name: `Categoría ${index}`, color: 'rgb(1, 2, 3)' }))
		component.days = [{ start: '2026-12-24', title: '-95', isPositive: false, marks }]
		component.ngOnChanges()
		fixture.detectChanges()
		const cell: HTMLElement = fixture.nativeElement.querySelector('.mp-day-negative')

		expect(cell.querySelectorAll('.mp-dot').length).toBe(4)
		expect(cell.textContent).toBe('-95+2')
	})
})
