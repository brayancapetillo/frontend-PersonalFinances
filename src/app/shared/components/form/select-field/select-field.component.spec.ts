// - Angular Imports
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'

// - Component's Imports
import { SelectFieldComponent } from './select-field.component'

describe('SelectFieldComponent', () => {
	let fixture: ComponentFixture<SelectFieldComponent<{ id: number; name: string }>>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [SelectFieldComponent], providers: [provideNoopAnimations()] })
		fixture = TestBed.createComponent(SelectFieldComponent<{ id: number; name: string }>)
		fixture.componentRef.setInput('label', 'Cuenta')
		fixture.componentRef.setInput('placeholder', 'Elige una cuenta')
		fixture.componentRef.setInput('options', [
			{ id: 1, name: 'Nómina' },
			{ id: 2, name: 'Ahorro' }
		])
	})

	/** What the field shows with a value. */
	const shown = (value: unknown): string => {
		fixture.componentInstance.writeValue(value)
		fixture.detectChanges()
		tick()
		fixture.detectChanges()

		return (fixture.nativeElement as HTMLElement).querySelector('[role=combobox]')!.textContent!.trim()
	}

	it('should show the name of what is chosen, and the placeholder when it is none of the options', fakeAsync(() => {
		expect(shown(2)).toBe('Ahorro')
		expect(shown(0)).toBe('Elige una cuenta')
	}))

	it('should tell the form the identifier of the option', fakeAsync(() => {
		const choices: unknown[] = []
		fixture.componentInstance.registerOnChange((value: unknown) => choices.push(value))
		shown(null)

		fixture.nativeElement.querySelector('.p-dropdown').click()
		fixture.detectChanges()
		tick()
		document.querySelectorAll<HTMLElement>('.p-dropdown-item')[1].click()
		fixture.detectChanges()
		tick()

		expect(choices).toEqual([2])
	}))

	it('should leave the choice to the user, even without a placeholder', fakeAsync(() => {
		const choices: unknown[] = []
		fixture.componentInstance.registerOnChange((value: unknown) => choices.push(value))
		fixture.componentRef.setInput('placeholder', '')
		shown(null)
		shown(2)

		expect(choices).toEqual([])
	}))

	it('should take the options as they are when they have no name', fakeAsync(() => {
		fixture.componentRef.setInput('optionLabel', '')
		fixture.componentRef.setInput('optionValue', '')
		fixture.componentRef.setInput('options', [3, 6, 12])

		expect(shown(12)).toBe('12')
	}))
})
