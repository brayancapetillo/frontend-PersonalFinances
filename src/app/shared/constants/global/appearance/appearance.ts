// - Interface's Imports
import { accentOption, appearance, themeOption } from '@shared/interfaces/appearance/appearance'

export const DEFAULT_APPEARANCE: appearance = {
	followSystem: false,
	theme: 'classic',
	accent: 'own',
	fontSize: 16,
	reduceMotion: false,
	highContrast: false
}

/** The designs, in the order they are offered. The first one is how the application ships. */
export const THEMES: readonly themeOption[] = [
	{
		name: 'classic',
		label: $localize`Original`,
		description: $localize`Relieve suave y dorado`,
		homeLayout: 'original',
		hasBanner: false,
		spentGauge: 'bars',
		flowChart: 'bars',
		palette: 'vivid',
		preview: {
			light: { backdrop: '#e3e9f7', card: '#eef2fc', accent: '#eec55b', line: '#c3ccdf' },
			dark: { backdrop: '#161616', card: '#242424', accent: '#eec55b', line: '#4a4a4a' }
		}
	},
	{
		name: 'glass',
		label: $localize`Cristal`,
		description: $localize`Vidrio azul hielo`,
		homeLayout: 'classic',
		hasBanner: false,
		spentGauge: 'bars',
		flowChart: 'waves',
		palette: 'vivid',
		preview: {
			light: { backdrop: 'linear-gradient(150deg, #bfe6f0, #b9c4ee)', card: '#ffffffb3', accent: '#27357f', line: '#8b9ccb' },
			dark: { backdrop: 'linear-gradient(150deg, #12405a, #141d4a)', card: '#a4b8ff33', accent: '#3b56d6', line: '#8fa3e0' }
		}
	},
	{
		name: 'aqua',
		label: $localize`Aqua`,
		description: $localize`Celeste, con tu saldo al frente`,
		homeLayout: 'classic',
		hasBanner: true,
		spentGauge: 'bars',
		flowChart: 'bars',
		palette: 'vivid',
		preview: {
			light: { backdrop: 'linear-gradient(150deg, #b9d1f1, #dff0f6)', card: '#ffffffbf', accent: '#0f7f94', line: '#9db9da' },
			dark: { backdrop: 'linear-gradient(150deg, #17508f, #041a38)', card: '#cbe2ff33', accent: '#6fdbe5', line: '#6f9bce' }
		}
	},
	{
		name: 'arctic',
		label: $localize`Ártico`,
		description: $localize`Acero azul y líneas de luz`,
		homeLayout: 'mosaic',
		hasBanner: false,
		spentGauge: 'thermometer',
		flowChart: 'waves',
		palette: 'bright',
		preview: {
			light: { backdrop: 'linear-gradient(120deg, #a9bfd2, #2c5d8b 45%, #7f9fbc)', card: '#ffffff33', accent: '#ffffff', line: '#b4eeff' },
			dark: { backdrop: 'linear-gradient(120deg, #0e2c49, #04101e 50%, #14385a)', card: '#cfe8ff26', accent: '#a3eaff', line: '#5a86ab' }
		}
	},
	{
		name: 'iris',
		label: $localize`Iris`,
		description: $localize`Lavanda, burbujas e iconos 3D`,
		homeLayout: 'mosaic',
		hasBanner: false,
		spentGauge: 'bars',
		flowChart: 'waves',
		palette: 'lavender',
		preview: {
			light: { backdrop: 'linear-gradient(150deg, #8f90f7, #c9d0ea 45%, #fbe3ea)', card: '#ffffffb3', accent: '#1f2150', line: '#8f90f7' },
			dark: { backdrop: 'linear-gradient(150deg, #5b57d0, #262a50 45%, #5f4f8a)', card: '#ffffff26', accent: '#0f1026', line: '#a9aafc' }
		}
	}
]

/** The sizes of text, in pixels, from the smallest. */
export const FONT_SIZES: ReadonlyArray<{ value: number; label: string }> = [
	{ value: 14, label: $localize`Muy pequeño` },
	{ value: 15, label: $localize`Pequeño` },
	{ value: 16, label: $localize`Normal` },
	{ value: 17, label: $localize`Grande` },
	{ value: 18, label: $localize`Muy grande` }
]

export const ACCENTS: readonly accentOption[] = [
	{ name: 'own', label: $localize`El del tema`, color: 'var(--accent-own)' },
	{ name: 'blue', label: $localize`Azul`, color: '#4f8df7' },
	{ name: 'green', label: $localize`Verde`, color: '#1fae7a' },
	{ name: 'purple', label: $localize`Morado`, color: '#7c5cff' },
	{ name: 'coral', label: $localize`Coral`, color: '#f2695c' },
	{ name: 'pink', label: $localize`Rosa`, color: '#e0559b' },
	// Its old name, `gold`, was the one of the default: with another one, the cookies that carry it go to the accent of the theme
	{ name: 'amber', label: $localize`Dorado`, color: '#d9a92f' }
]

/** How the rest of the palette comes out of the base tone: mixed with white or black, by percentage. */
export const ACCENT_SHADES: ReadonlyArray<{ shade: number; mix: 'white' | 'black'; amount: number }> = [
	{ shade: 50, mix: 'white', amount: 90 },
	{ shade: 100, mix: 'white', amount: 78 },
	{ shade: 200, mix: 'white', amount: 50 },
	{ shade: 300, mix: 'white', amount: 22 },
	{ shade: 400, mix: 'white', amount: 0 },
	{ shade: 500, mix: 'black', amount: 18 },
	{ shade: 600, mix: 'black', amount: 30 },
	{ shade: 700, mix: 'black', amount: 42 },
	{ shade: 800, mix: 'black', amount: 56 },
	{ shade: 900, mix: 'black', amount: 64 },
	{ shade: 950, mix: 'black', amount: 82 }
]
