/** @type {import('tailwindcss').Config} */
module.exports = {
	content: ['./src/**/*.{html,ts,scss}'],
	darkMode: 'class',
	theme: {
		extend: {
			colors: {
				primary: {
					50: 'var(--color-primary-50)',
					100: 'var(--color-primary-100)',
					200: 'var(--color-primary-200)',
					300: 'var(--color-primary-300)',
					400: 'var(--color-primary-400)',
					500: 'var(--color-primary-500)',
					600: 'var(--color-primary-600)',
					700: 'var(--color-primary-700)',
					800: 'var(--color-primary-800)',
					900: 'var(--color-primary-900)',
					950: 'var(--color-primary-950)'
				},
				success: 'var(--color-success)',
				warning: 'var(--color-warning)',
				danger: 'var(--color-danger)',
				info: 'var(--color-info)',
				help: 'var(--color-help)',

				'surface-ground': 'var(--my-surface-ground)',
				'surface-section': 'var(--my-surface-section)',
				'surface-card': 'var(--my-surface-card)',
				'surface-overlay': 'var(--my-surface-overlay)',
				'surface-border': 'var(--my-surface-border)',
				'surface-hover': 'var(--my-surface-hover)',
				'light-surface': 'var(--light-surface)',
				'light-line': 'var(--light-line)',
				'dark-surface': 'var(--dark-surface)',
				'dark-line': 'var(--dark-line)',
				maskbg: 'var(--my-maskbg)',
				'highlight-bg': 'var(--my-highlight-bg)'
			},
			textColor: {
				'base-color': 'var(--my-text-color)',
				'base-color-secundary': 'var(--my-text-color-secondary)',
				'highlight-color': 'var(--my-highlight-text-color)'
			},
			/*
			 * What changes with the design chosen in the settings: `src/app/styles/themes`
			 * gives these variables their value.
			 */
			fontWeight: {
				light: 'var(--weight-light)',
				medium: 'var(--weight-medium)'
			},
			borderRadius: {
				lg: 'var(--radius-lg)',
				xl: 'var(--radius-xl)',
				'2xl': 'var(--radius-2xl)',
				control: 'var(--radius-control)',
				card: 'var(--radius-card)',
				dialog: 'var(--radius-dialog)'
			},
			/* From the lowest to the highest, lit by the focus, and carved in */
			boxShadow: {
				'np-xl': 'var(--np-xl)',
				'np-2xl': 'var(--np-2xl)',
				'np-3xl': 'var(--np-3xl)',
				'np-input-sm': 'var(--np-input-sm)',
				'np-input-sm-hover': 'var(--np-input-sm-hover)',
				'np-input-sm-focus': 'var(--np-input-sm-focus)',
				'np-input-sm-focus-invert': 'var(--np-input-sm-focus-invert)',
				check: 'var(--np-check, 0 0.125rem 0.25rem var(--shadow-color-inset))'
			},
			dropShadow: {
				'np-2xl': '0 0.75rem 0.75rem var(--shadow-color-inset)'
			},
			keyframes: {
				'wipe-down': {
					'0%': { transform: 'translateY(0)' },
					'100%': { transform: 'translateY(2.5rem)' }
				},
				'wipe-up': {
					'0%': { transform: 'translateY(-2.5rem)' },
					'100%': { transform: 'translateY(0)' }
				}
			},
			animation: {
				'wipe-down': 'wipe-down 0.6s ease-in-out forwards',
				'wipe-up': 'wipe-up 0.6s ease-in-out forwards'
			}
		}
	},
	/* `classic:` is for what only the original design has */
	plugins: [({ addVariant }) => addVariant('classic', ":root[data-theme='classic'] &")]
}
