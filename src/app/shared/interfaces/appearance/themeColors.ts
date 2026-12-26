/** Colours that carry a meaning, the same in both themes. */
export type statusColor = 'success' | 'warning' | 'danger' | 'info' | 'help'

/** The colours of the theme in use, resolved for what cannot read CSS variables, like a canvas. All of them as `#rrggbb`. */
export interface themeColors extends Record<statusColor, string> {
	isDark: boolean
	text: string
	textSecondary: string
	/** Labels of an axis, readable on both themes */
	axis: string
	highlight: string
	/** Background of the cards, where the charts are drawn */
	surface: string
	shadow: string
	shadowInset: string
	/** Palette of the accent, from the lightest to the darkest */
	primary: readonly string[]
}
