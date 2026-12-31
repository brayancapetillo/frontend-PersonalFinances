// - Angular Imports
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Component's Imports
import { FlowWavesComponent } from './flow-waves.component'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

describe('FlowWavesComponent', () => {
	let fixture: ComponentFixture<FlowWavesComponent>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [FlowWavesComponent], providers: provideTesting() })
		fixture = TestBed.createComponent(FlowWavesComponent)
		fixture.componentRef.setInput('data', {
			labels: ['nov', 'dic'],
			barSerie: { title: 'Gastos', data: [100, 250.5] },
			lineSerie: { title: 'Ingresos', data: [900, 1000] }
		})
		fixture.detectChanges()
	})

	it('should draw the figures, and tell the last month to whoever cannot see them', () => {
		const chart: HTMLElement = fixture.nativeElement.querySelector('[role=img]')

		expect(chart.querySelector('canvas')).not.toBeNull()
		expect(chart.getAttribute('aria-label')).toBe('dic: Ingresos $1,000.00, Gastos $250.50')
	})
})
