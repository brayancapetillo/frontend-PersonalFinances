// - Angular Imports
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing'

// - Component's Imports
import { MoneyFieldComponent } from './money-field.component'

describe('MoneyFieldComponent', () => {
	let fixture: ComponentFixture<MoneyFieldComponent>
	let component: MoneyFieldComponent

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [MoneyFieldComponent] })
		fixture = TestBed.createComponent(MoneyFieldComponent)
		component = fixture.componentInstance
	})

	/** What the field shows. */
	const shown = (): string => (fixture.nativeElement as HTMLElement).querySelector('input')!.value

	it('should show an amount as money', fakeAsync(() => {
		component.writeValue(1540.1)
		fixture.detectChanges()
		tick()
		fixture.detectChanges()

		expect(shown()).toBe('$1,540.10')
	}))

	it('should tell the form the number, not its text', () => {
		const amounts: (number | null)[] = []
		component.registerOnChange((amount: number | null) => amounts.push(amount))

		component.write(1540.1)
		component.write(null)

		expect(amounts).toEqual([1540.1, null])
	})
})
