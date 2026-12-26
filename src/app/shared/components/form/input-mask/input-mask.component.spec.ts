import { ComponentFixture, TestBed } from '@angular/core/testing'

import { InputMaskComponent } from './input-mask.component'
import { provideTesting } from '@testing/provideTesting'
import { FormControl } from '@angular/forms'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('InputMaskComponent', () => {
	let component: InputMaskComponent
	let fixture: ComponentFixture<InputMaskComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [InputMaskComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(InputMaskComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('control', new FormControl(''))
		fixture.componentRef.setInput('mask', '9999')
		fixture.componentRef.setInput('icon', faUser)
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
