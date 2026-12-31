import { ComponentFixture, TestBed } from '@angular/core/testing'

import { MonthBarsComponent } from './month-bars.component'

describe('MonthBarsComponent', () => {
	let fixture: ComponentFixture<MonthBarsComponent>
	const draw = (income: number[], expense: number[]): MonthBarsComponent => {
		fixture.componentRef.setInput('data', {
			labels: income.map((_: number, index: number) => `mes ${index}`),
			barSerie: { title: 'Gastos', data: expense },
			lineSerie: { title: 'Ingresos', data: income }
		})
		fixture.detectChanges()

		return fixture.componentInstance
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [MonthBarsComponent] })
		fixture = TestBed.createComponent(MonthBarsComponent)
	})

	it('should measure every bar against the tallest one', () => {
		const { months } = draw([1000, 2000], [500, 4000])

		expect(months.map(({ income, expense }) => [income, expense])).toEqual([
			[25, 13],
			[50, 100]
		])
	})

	it('should draw flat bars when nothing moved, and say the figures in words', () => {
		const { months } = draw([0], [0])

		expect([months[0].income, months[0].expense]).toEqual([0, 0])
		expect(months[0].description).toContain('Gastos')
	})
})
