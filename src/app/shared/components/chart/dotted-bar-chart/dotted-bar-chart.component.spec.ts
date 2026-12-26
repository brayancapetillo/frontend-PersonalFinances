import { ComponentFixture, TestBed } from '@angular/core/testing'

import { DottedBarChartComponent } from './dotted-bar-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('DottedBarChartComponent', () => {
	let component: DottedBarChartComponent
	let fixture: ComponentFixture<DottedBarChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [DottedBarChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(DottedBarChartComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('optionChartDotted', {
			title: 'Flujo',
			showLegend: true,
			data: { labels: ['ene'], barSerie: { title: 'Gasto', data: [1] }, lineSerie: { title: 'Ingreso', data: [2] } }
		})
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
