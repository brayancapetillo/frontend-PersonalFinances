// - Interface's Imports
import { conceptUse } from '@shared/interfaces/dtos/transaction/concept'

// - Util's Imports
import { conceptKey, conceptsOf, knownConcept, movementName, movementNote, suggestConcepts } from './concept'

const FOOD: number = 7
const CLOTHING: number = 9

const use = (concept: string, uses: number, idCategory: number = FOOD): conceptUse => ({ concept, uses, idCategory, lastUsed: '2026-12-01' })

describe('concepts', () => {
	const concepts: conceptUse[] = [use('Tacos', 8), use('Hamburguesas', 4), use('Pastel', 3), use('Tacos', 2, CLOTHING), use('Atún', 1)]

	it('should tell when two concepts are the same one', () => {
		expect(new Set(['Tacos', ' tacos', 'TÁCOS ', 'ta\u0301cos'].map(conceptKey)).size).toBe(1)
		expect(conceptKey('Café  con   leche')).toBe('cafe con leche')
		expect(conceptKey(undefined)).toBe('')
	})

	it('should offer the ones of the category, the most used first', () => {
		expect(suggestConcepts(concepts, '', FOOD)).toEqual(['Tacos', 'Hamburguesas', 'Pastel', 'Atún'])
		expect(suggestConcepts(concepts, '', CLOTHING)).toEqual(['Tacos'])
		expect(suggestConcepts(concepts, 'ATUN', FOOD)).toEqual(['Atún'])
		expect(suggestConcepts(concepts, 'pozole', FOOD)).toEqual([])
	})

	it('should put first the ones that start the same way, and not repeat them without a category', () => {
		expect(suggestConcepts(concepts, 'a', FOOD)[0]).toBe('Atún')
		expect(suggestConcepts(concepts, 'ta', null)).toEqual(['Tacos'])
	})

	it('should keep the spelling a concept already has in its category', () => {
		expect(knownConcept(concepts, ' tacos ', FOOD)).toBe('Tacos')
		expect(knownConcept(concepts, 'pozole  rojo', FOOD)).toBe('pozole rojo')
		expect(knownConcept(concepts, null, FOOD)).toBe('')
	})

	it('should name a movement with its concept, or with its note when it has none', () => {
		expect([movementName, movementNote].map((of) => of({ concept: 'Tacos', description: 'con Juan' }))).toEqual(['Tacos', 'con Juan'])
		expect([movementName, movementNote].map((of) => of({ concept: '', description: 'REST TAQ 0231' }))).toEqual(['REST TAQ 0231', ''])
		expect(movementName({ description: 'De antes' })).toBe('De antes')
	})

	it('should count how many times each one was used', () => {
		const movement = (concept: string, day: number, idCategory: number = FOOD) => ({
			concept,
			idCategory,
			description: '',
			transactionDate: `2026-12-0${day}`
		})

		expect(conceptsOf([movement('Pizza', 9), movement('Tacos', 1), movement('tacos', 5), movement('', 2), movement('Tacos', 1, CLOTHING)])).toEqual([
			{ idCategory: FOOD, concept: 'Tacos', uses: 2, lastUsed: '2026-12-05' },
			{ idCategory: FOOD, concept: 'Pizza', uses: 1, lastUsed: '2026-12-09' },
			{ idCategory: CLOTHING, concept: 'Tacos', uses: 1, lastUsed: '2026-12-01' }
		])
	})
})
