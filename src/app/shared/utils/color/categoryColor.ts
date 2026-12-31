// - Constant's Imports
import { ECategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { CATEGORY_PALETTES } from '@shared/constants/global/catalog/categoryTypeColors'
import { THEMES } from '@shared/constants/global/appearance/appearance'

// - Interface's Imports
import { themeOption } from '@shared/interfaces/appearance/appearance'

/** What has no category, like a transfer. */
const NEUTRAL_COLOR: string = 'var(--my-text-color-secondary)'

/**
 * Colour of a category, which is the one of its type: all the categories of a
 * type share it, also the ones the user creates. The tone is the one of the design
 * in use, which `AppearanceService` writes on the document.
 *
 * @param {number | null} idCategoryType - Type of the category; null for what has none.
 * @returns {string} A CSS colour, the same one on every screen.
 */
export const categoryColor = (idCategoryType: number | null): string => {
	const { palette }: themeOption = THEMES.find(({ name }: themeOption) => name === document.documentElement.dataset['theme']) ?? THEMES[0]

	return CATEGORY_PALETTES[palette][idCategoryType as ECategoryType] ?? NEUTRAL_COLOR
}
