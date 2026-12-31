import { TestBed } from '@angular/core/testing'

import { MoneyFlowComponent } from './money-flow.component'
import { AppearanceService } from '@core/services/auth/theme/appearance.service'
import { themeName } from '@shared/interfaces/appearance/appearance'
import { provideTesting } from '@testing/provideTesting'

describe('MoneyFlowComponent', () => {
	const drawnWith = (theme: themeName): HTMLElement => {
		TestBed.configureTestingModule({ imports: [MoneyFlowComponent], providers: provideTesting() })
		TestBed.inject(AppearanceService).update({ theme })

		const fixture = TestBed.createComponent(MoneyFlowComponent)
		fixture.componentRef.setInput('data', {
			labels: ['nov'],
			barSerie: { title: 'Gastos', data: [10] },
			lineSerie: { title: 'Ingresos', data: [20] }
		})
		fixture.detectChanges()

		return fixture.nativeElement
	}

	afterEach(() => TestBed.inject(AppearanceService).reset())

	it('should draw bars in the original design', () => {
		expect(drawnWith('classic').querySelector('app-dotted-bar-chart')).not.toBeNull()
	})

	it('should draw waves in the ones that ask for them', () => {
		expect(drawnWith('iris').querySelector('app-flow-waves')).not.toBeNull()
	})
})
