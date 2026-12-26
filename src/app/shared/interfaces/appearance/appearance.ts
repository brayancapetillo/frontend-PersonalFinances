/** Accent colours the user can choose. `gold` is the one the application ships with. */
export type accentName = 'gold' | 'blue' | 'green' | 'purple' | 'coral' | 'pink'

export interface accentOption {
	name: accentName
	label: string
	/** Base tone, the 400 of the palette */
	color: string
}

/** How the application looks on this browser, besides the light or dark theme. */
export interface appearance {
	/** Whether the theme follows the operating system */
	followSystem: boolean
	accent: accentName
	/** Base text size in pixels: everything is measured in rem, so all of it scales */
	fontSize: number
	reduceMotion: boolean
	/** Darker texts and colours on the light theme, brighter on the dark one */
	highContrast: boolean
}
