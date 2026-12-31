// - Constant's Imports
import { DEFAULT_APPEARANCE, THEMES } from '@shared/constants/global/appearance/appearance'

// - Util's Imports
import { categoryColor } from './categoryColor'

describe('categoryColor', () => {
	afterEach(() => (document.documentElement.dataset['theme'] = DEFAULT_APPEARANCE.theme))

	for (const { name } of THEMES) {
		it(`should give each type of category its own colour in ${name}`, () => {
			document.documentElement.dataset['theme'] = name

			const colors: string[] = Array.from({ length: 13 }, (_, index) => categoryColor(index + 1))

			expect(new Set(colors).size).toBe(13)
			expect(colors.every((color: string) => color.startsWith('#'))).toBeTrue()
		})
	}

	it('should leave neutral what has no type, or one it does not know', () => {
		expect(categoryColor(null)).toContain('var(')
		expect(categoryColor(99)).toBe(categoryColor(null))
	})
})
