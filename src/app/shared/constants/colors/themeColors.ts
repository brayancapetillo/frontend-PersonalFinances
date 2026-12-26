/**
 * Greys of the charts, from the lightest to the darkest.
 *
 * They are the only colours defined here: the rest live in `styles.scss` and
 * the charts read them through `ThemeColorsService`.
 */
export const GRAY_SCALE: readonly string[] = [
	'#f6f7f9',
	'#f2f6ff',
	'#d7d9e0',
	'#b4b9c5',
	'#8a92a6',
	'#6c758b',
	'#5d657b',
	'#474c5d',
	'#3d424f',
	'#363944',
	'#24252d'
]

/** Raised look of the chart tooltips. They are part of the page, so they can use its variables. */
export const TOOLTIP_SHADOW: string = 'box-shadow: -0.25rem -0.25rem 0.5rem 0 var(--shadow-color), 0.25rem 0.25rem 0.5rem 0 var(--shadow-color-inset)'
