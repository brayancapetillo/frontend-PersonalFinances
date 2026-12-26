import { ComponentFixture, TestBed } from '@angular/core/testing'

import { DashboardComponent } from './dashboard.component'
import { provideTesting } from '@testing/provideTesting'

describe('DashboardComponent', () => {
	let component: DashboardComponent
	let fixture: ComponentFixture<DashboardComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [DashboardComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(DashboardComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
