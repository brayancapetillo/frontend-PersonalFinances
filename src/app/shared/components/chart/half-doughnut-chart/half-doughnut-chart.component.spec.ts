import { ComponentFixture, TestBed } from '@angular/core/testing'

import { HalfDoughnutChartComponent } from './half-doughnut-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('HalfDoughnutChartComponent', () => {
	let component: HalfDoughnutChartComponent
	let fixture: ComponentFixture<HalfDoughnutChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [HalfDoughnutChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(HalfDoughnutChartComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('optionHalfDoughnut', {
			data: [
				{ name: 'Gastado', value: 40, type: 1 },
				{ name: 'Disponible', value: 60, type: 2 }
			]
		})
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})
