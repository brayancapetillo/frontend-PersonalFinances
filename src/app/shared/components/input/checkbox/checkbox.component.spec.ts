import { ComponentFixture, TestBed } from '@angular/core/testing'

import { CheckboxComponent } from './checkbox.component'
import { provideTesting } from '@testing/provideTesting'

describe('CheckboxComponent', () => {
	let component: CheckboxComponent
	let fixture: ComponentFixture<CheckboxComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CheckboxComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(CheckboxComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
