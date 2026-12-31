/** The designs of the application. Each one is a file of `styles/themes`. */
export type themeName = 'classic' | 'glass' | 'aqua' | 'arctic' | 'iris'

/** How the pieces of the home are arranged. */
export type homeLayout = 'original' | 'classic' | 'mosaic'

/** Tones of the types of category. */
export type categoryPalette = 'vivid' | 'bright' | 'lavender'

/** What a design changes besides its style sheet, and how it is offered in the settings. */
export interface themeOption {
	name: themeName
	label: string
	/** A few words about how it feels */
	description: string
	homeLayout: homeLayout
	/** Whether the home opens with the balance in a banner with a picture */
	hasBanner: boolean
	/** How the mosaic says what is gone of the month */
	spentGauge: 'bars' | 'thermometer'
	/** How what comes in is compared with what goes out */
	flowChart: 'bars' | 'waves'
	palette: categoryPalette
	/** Its colours in the light theme and in the dark one, for the small drawing of the settings */
	preview: Record<'light' | 'dark', themePreview>
}

/** The colours of the small drawing of a design. */
export interface themePreview {
	backdrop: string
	card: string
	/** The card that stands out, or the filled button */
	accent: string
	line: string
}

/** Accent colours the user can choose. `own` is the one of each design. */
export type accentName = 'own' | 'amber' | 'blue' | 'green' | 'purple' | 'coral' | 'pink'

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
	theme: themeName
	accent: accentName
	/** Base text size in pixels: everything is measured in rem, so all of it scales */
	fontSize: number
	reduceMotion: boolean
	/** Darker texts and colours on the light theme, brighter on the dark one */
	highContrast: boolean
}
