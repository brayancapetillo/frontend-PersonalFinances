// - Interface's Imports
import { accentOption, appearance } from '@shared/interfaces/appearance/appearance'

export const DEFAULT_APPEARANCE: appearance = { followSystem: false, accent: 'gold', fontSize: 16, reduceMotion: false, highContrast: false }

/** The sizes of text, in pixels, from the smallest. */
export const FONT_SIZES: ReadonlyArray<{ value: number; label: string }> = [
	{ value: 14, label: $localize`Muy pequeño` },
	{ value: 15, label: $localize`Pequeño` },
	{ value: 16, label: $localize`Normal` },
	{ value: 17, label: $localize`Grande` },
	{ value: 18, label: $localize`Muy grande` }
]

export const ACCENTS: readonly accentOption[] = [
	{ name: 'gold', label: $localize`Dorado`, color: 'var(--accent-gold)' },
	{ name: 'blue', label: $localize`Azul`, color: '#4f8df7' },
	{ name: 'green', label: $localize`Verde`, color: '#1fae7a' },
	{ name: 'purple', label: $localize`Morado`, color: '#7c5cff' },
	{ name: 'coral', label: $localize`Coral`, color: '#f2695c' },
	{ name: 'pink', label: $localize`Rosa`, color: '#e0559b' }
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
