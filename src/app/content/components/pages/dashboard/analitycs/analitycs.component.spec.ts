import { ComponentFixture, TestBed } from '@angular/core/testing'

import { AnalitycsComponent } from './analitycs.component'
import { provideTesting } from '@testing/provideTesting'

describe('AnalitycsComponent', () => {
	let component: AnalitycsComponent
	let fixture: ComponentFixture<AnalitycsComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AnalitycsComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(AnalitycsComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
