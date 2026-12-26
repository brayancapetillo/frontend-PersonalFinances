import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InputDateComponent } from './input-date.component'
import { provideTesting } from '@testing/provideTesting'
import { FormControl } from '@angular/forms'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('InputDateComponent', () => {
	let component: InputDateComponent
	let fixture: ComponentFixture<InputDateComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InputDateComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InputDateComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('control', new FormControl(null))
		fixture.componentRef.setInput('icon', faUser)
		fixture.componentRef.setInput('dateFormat', 'dd/mm/yy')
		fixture.componentRef.setInput('readOnly', true)
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
