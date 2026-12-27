import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InputSelectComponent } from './input-select.component'
import { provideTesting } from '@testing/provideTesting'
import { FormControl } from '@angular/forms'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('InputSelectComponent', () => {
	let component: InputSelectComponent<unknown>
	let fixture: ComponentFixture<InputSelectComponent<unknown>>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InputSelectComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InputSelectComponent<unknown>)
		component = fixture.componentInstance
		fixture.componentRef.setInput('control', new FormControl(null))
		fixture.componentRef.setInput('icon', faUser)
		fixture.componentRef.setInput('options', [{ name: 'BBVA' }])
		fixture.componentRef.setInput('optionLabel', 'name')
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
