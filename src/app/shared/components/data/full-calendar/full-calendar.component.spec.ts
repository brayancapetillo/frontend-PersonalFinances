import { ComponentFixture, TestBed } from '@angular/core/testing'

import { FullCalendarComponent } from './full-calendar.component'
import { provideTesting } from '@testing/provideTesting'

describe('FullCalendarComponent', () => {
	let component: FullCalendarComponent
	let fixture: ComponentFixture<FullCalendarComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [FullCalendarComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(FullCalendarComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
