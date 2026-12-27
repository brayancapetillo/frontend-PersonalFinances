import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InputComponent } from './input.component'
import { provideTesting } from '@testing/provideTesting'
import { FormControl } from '@angular/forms'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('InputComponent', () => {
	let component: InputComponent
	let fixture: ComponentFixture<InputComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InputComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InputComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('control', new FormControl(''))
		fixture.componentRef.setInput('type', 'text')
		fixture.componentRef.setInput('placeHolder', 'Nombre')
		fixture.componentRef.setInput('icon', faUser)
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})

	it('should pass on what the user types', () => {
		const input: HTMLInputElement = fixture.nativeElement.querySelector('input')
		input.value = 'Nómina'
		input.dispatchEvent(new Event('input'))

		expect(component.control.value).toBe('Nómina')
	})
})
