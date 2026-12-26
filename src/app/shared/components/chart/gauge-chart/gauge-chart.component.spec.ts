import { ComponentFixture, TestBed } from '@angular/core/testing'

import { GaugeChartComponent } from './gauge-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('GaugeChartComponent', () => {
	let component: GaugeChartComponent
	let fixture: ComponentFixture<GaugeChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [GaugeChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(GaugeChartComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('dataGaugeChart', { title: 'Uso', maxvalue: 100, value: 40 })
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
