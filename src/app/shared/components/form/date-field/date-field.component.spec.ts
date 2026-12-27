// - Angular Imports
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Component's Imports
import { DateFieldComponent } from './date-field.component'

describe('DateFieldComponent', () => {
	let component: DateFieldComponent
	let fixture: ComponentFixture<DateFieldComponent>
	let days: string[]

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [DateFieldComponent] })
		fixture = TestBed.createComponent(DateFieldComponent)
		component = fixture.componentInstance
		days = []
		component.registerOnChange((day: string) => days.push(day))
	})

	it('should read and write the day the way a native input does, without moving it to another one', () => {
		component.writeValue('1999-08-15')
		expect([component.date?.getFullYear(), component.date?.getMonth(), component.date?.getDate()]).toEqual([1999, 7, 15])

		component.choose(new Date(2001, 0, 1, 23, 59))
		component.choose(null)
		expect(days).toEqual(['2001-01-01', ''])
	})

	it('should have no limits while nobody sets them', () => {
		component.min = ''
		component.max = '2026-12-27'

		expect(component.minDate).toBeUndefined()
		expect(component.maxDate.getDate()).toBe(27)
	})
})
