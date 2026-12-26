import { ComponentFixture, TestBed } from '@angular/core/testing'

import { DoubleBarChartComponent } from './double-bar-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('DoubleBarChartComponent', () => {
	let component: DoubleBarChartComponent
	let fixture: ComponentFixture<DoubleBarChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [DoubleBarChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(DoubleBarChartComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
