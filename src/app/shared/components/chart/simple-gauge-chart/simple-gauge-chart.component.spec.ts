import { ComponentFixture, TestBed } from '@angular/core/testing'

import { SimpleGaugeChartComponent } from './simple-gauge-chart.component'
import { provideTesting } from '@testing/provideTesting'
import { faUser } from '@fortawesome/free-solid-svg-icons'

describe('SimpleGaugeChartComponent', () => {
	let component: SimpleGaugeChartComponent
	let fixture: ComponentFixture<SimpleGaugeChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SimpleGaugeChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(SimpleGaugeChartComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('dataSimpleGauge', { icon: faUser, maxvalue: 100, value: 40, color: 'success' })
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
