// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'

/** The shadow of a piece of a chart, as the canvas wants it. */
export interface chartShadow {
	shadowBlur?: number
	shadowOffsetX?: number
	shadowOffsetY?: number
	shadowColor?: string
}

/**
 * One of the two shadows that raise a chart over its card: the light goes to the
 * top left, and the shade to the bottom right. Nothing in the designs without relief.
 *
 * @param {themeColors} colors - The colours in use.
 * @param {number} offset - Where it falls, in pixels: below zero is the light.
 * @returns {chartShadow}
 */
export const reliefShadow = (colors: themeColors, offset: number): chartShadow =>
	colors.hasRelief
		? { shadowBlur: 16, shadowOffsetX: offset, shadowOffsetY: offset, shadowColor: offset > 0 ? colors.shadowInset : colors.shadow }
		: {}
