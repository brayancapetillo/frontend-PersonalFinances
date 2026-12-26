// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { combineLatest, fromEvent, map, Observable, shareReplay, startWith } from 'rxjs'

// - Constant's Imports
import { ACCENT_SHADES } from '@shared/constants/global/appearance/appearance'

// - Interface's Imports
import { themeColors } from '@shared/interfaces/appearance/themeColors'

// - Service's Imports
import { AppearanceService } from '@core/services/auth/theme/appearance.service'
import { ThemeService } from '@core/services/auth/theme/theme.service'

/**
 * The colours of `styles.scss`, for the charts and whatever else draws on a
 * canvas, where a CSS variable means nothing.
 *
 * They are read again when the theme or the accent changes, so a colour is
 * written in one place only and the charts follow it like the rest.
 */
@Injectable({
	providedIn: 'root'
})
export class ThemeColorsService {
	//+===================== SERVICES =====================+\\
	private readonly appearanceService: AppearanceService = inject(AppearanceService)
	private readonly themeService: ThemeService = inject(ThemeService)

	/**
	 * The colours in use. The `load` of the window counts as a change: in
	 * production the style sheet can arrive after the application starts.
	 */
	public readonly colors: Observable<themeColors> = combineLatest([
		this.themeService.darkTheme,
		this.appearanceService.appearance,
		fromEvent(window, 'load').pipe(startWith(null))
	]).pipe(
		map(([isDark]) => this.read(isDark)),
		shareReplay({ bufferSize: 1, refCount: true })
	)

	//&===================== PRIVATE ======================&\\
	/**
	 * Reads every colour from the document.
	 *
	 * @private
	 * @param {boolean} isDark - Whether the dark theme is on.
	 * @returns {themeColors}
	 */
	private read(isDark: boolean): themeColors {
		// Under the body, because the variables of the dark theme hang from it
		const probe: HTMLElement = document.body.appendChild(document.createElement('span'))
		const color = (variable: string): string => this.resolve(probe, variable)

		const colors: themeColors = {
			isDark,
			text: color('--my-text-color'),
			textSecondary: color('--my-text-color-secondary'),
			axis: color('--chart-axis'),
			highlight: color('--my-highlight-text-color'),
			surface: color('--my-surface-section'),
			shadow: color('--shadow-color'),
			shadowInset: color('--shadow-color-inset'),
			success: color('--color-success'),
			warning: color('--color-warning'),
			danger: color('--color-danger'),
			info: color('--color-info'),
			help: color('--color-help'),
			primary: ACCENT_SHADES.map(({ shade }: { shade: number }) => color(`--color-primary-${shade}`))
		}

		probe.remove()

		return colors
	}

	/**
	 * Value of a variable as `#rrggbb`. The browser works it out: a variable may
	 * hold another one, or a mix of two colours.
	 *
	 * @private
	 * @param {HTMLElement} probe - Element used to read it.
	 * @param {string} variable - Name of the variable.
	 * @returns {string}
	 */
	private resolve(probe: HTMLElement, variable: string): string {
		probe.style.color = `var(${variable})`

		const value: string = getComputedStyle(probe).color
		// A mix comes back as `color(srgb 0.5 0.2 0.1)`, anything else as `rgb(128, 51, 26)`
		const scale: number = value.startsWith('color(') ? 255 : 1
		const channels: string[] = value.match(/\d*\.?\d+(e-?\d+)?/g) ?? []

		return `#${channels
			.slice(0, 3)
			.map((channel: string) =>
				Math.round(Number(channel) * scale)
					.toString(16)
					.padStart(2, '0')
			)
			.join('')}`
	}
}
