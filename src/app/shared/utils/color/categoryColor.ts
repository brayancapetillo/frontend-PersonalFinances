// - Constant's Imports
import { ECategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { CATEGORY_TYPE_COLORS } from '@shared/constants/global/catalog/categoryTypeColors'

/** What has no category, like a transfer. */
const NEUTRAL_COLOR: string = 'var(--my-text-color-secondary)'

/**
 * Colour of a category, which is the one of its type: all the categories of a
 * type share it, also the ones the user creates.
 *
 * @param {number | null} idCategoryType - Type of the category; null for what has none.
 * @returns {string} A CSS colour, the same one on every screen.
 */
export const categoryColor = (idCategoryType: number | null): string => CATEGORY_TYPE_COLORS[idCategoryType as ECategoryType] ?? NEUTRAL_COLOR
