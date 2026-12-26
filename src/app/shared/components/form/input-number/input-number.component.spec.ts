import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InputNumberComponent } from './input-number.component'
import { provideTesting } from '@testing/provideTesting'
import { FormControl } from '@angular/forms'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('InputNumberComponent', () => {
	let component: InputNumberComponent
	let fixture: ComponentFixture<InputNumberComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InputNumberComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InputNumberComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('control', new FormControl(null))
		fixture.componentRef.setInput('placeHolder', 'Monto')
		fixture.componentRef.setInput('icon', faUser)
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
