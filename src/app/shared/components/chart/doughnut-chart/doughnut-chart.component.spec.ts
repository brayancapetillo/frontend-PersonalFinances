import { ComponentFixture, TestBed } from '@angular/core/testing'

import { DoughnutChartComponent } from './doughnut-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('DoughnutChartComponent', () => {
	let fixture: ComponentFixture<DoughnutChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({ imports: [DoughnutChartComponent], providers: provideTesting() }).compileComponents()

		fixture = TestBed.createComponent(DoughnutChartComponent)
		fixture.componentRef.setInput('title', 'Total')
		fixture.componentRef.setInput('total', 1500)
		fixture.componentRef.setInput('slices', [
			{ key: '7', name: 'Comida', value: 1000, color: '#f97316', opacity: 1, isClickable: true },
			{ key: '8', name: 'Ropa', value: 500, color: '#f97316', opacity: 1, isClickable: true }
		])
		fixture.detectChanges()
	})

	it('should say what the whole adds up', () => {
		expect((fixture.nativeElement as HTMLElement).textContent).toContain('$1,500')
	})
})
