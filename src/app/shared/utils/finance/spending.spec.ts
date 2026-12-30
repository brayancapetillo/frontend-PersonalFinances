// - Interface's Imports
import { conceptSpendRow, spendRow } from '@shared/interfaces/dtos/dashboard/spending'

// - Util's Imports
import { createMovement } from '@testing/snapshot'
import { OTHERS_KEY, slicesOf, spendByCategory, spendByConcept, splitByWeek } from './spending'

describe('spending', () => {
	it('should add up each category and compare it with the period before', () => {
		const current = [
			createMovement({ amount: 100.1 }),
			createMovement({ amount: 200.2 }),
			createMovement({ amount: 99.7, idCategory: 9, categoryName: 'Ropa' })
		]
		const [food, clothing] = spendByCategory(current, [createMovement({ amount: 200.2 })])

		expect(food).toEqual(jasmine.objectContaining({ idCategory: 7, amount: 300.3, share: 75, uses: 2, average: 150.15, percent: 50 }))
		expect(clothing).toEqual(jasmine.objectContaining({ name: 'Ropa', share: 25, percent: null }))
	})

	it('should add up the same concept written in several ways, and what has none', () => {
		const rows: conceptSpendRow[] = spendByConcept(
			[
				createMovement({ amount: 50, concept: 'Tacos' }),
				createMovement({ amount: 60, concept: 'tacos ' }),
				createMovement({ amount: 10, concept: '', description: 'Algo' })
			],
			[],
			'#f97316'
		)

		expect(rows.map(({ name, concept, amount, uses }) => ({ name, concept, amount, uses }))).toEqual([
			{ name: 'Tacos', concept: 'Tacos', amount: 110, uses: 2 },
			{ name: 'Sin concepto', concept: '', amount: 10, uses: 1 }
		])
		// Only the concepts have the colour of the category
		expect(rows[0].color).toBe('#f97316')
		expect(rows[1].color).not.toBe('#f97316')
	})

	it('should gather the small pieces of the doughnut, without losing money', () => {
		const rows: spendRow[] = spendByConcept(
			Array.from({ length: 10 }, (_, index) => createMovement({ concept: `Concepto ${index}`, amount: 100 - index })),
			[],
			'#f97316'
		)
		const slices = slicesOf(rows)

		expect(slices.length).toBe(7)
		expect(slices[6]).toEqual(jasmine.objectContaining({ key: OTHERS_KEY, name: 'Otros (4)', isClickable: false }))
		expect(slices.reduce((sum, { value }) => sum + value, 0)).toBe(955)
		expect(slicesOf(rows.slice(0, 7)).some(({ key }) => key === OTHERS_KEY)).toBeFalse()
	})

	it('should split the days of work from the weekend', () => {
		const on = (day: number, amount: number) => createMovement({ transactionDate: new Date(2026, 11, day, 23, 30).toISOString(), amount })

		// December 2026: the 4th is Friday, the 5th Saturday and the 6th Sunday
		expect(splitByWeek([on(4, 10), on(5, 20), on(6, 30), on(7, 40)])).toEqual({ weekdays: 50, weekend: 50 })
	})
})
