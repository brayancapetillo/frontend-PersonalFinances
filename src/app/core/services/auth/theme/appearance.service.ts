// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { BehaviorSubject, Observable } from 'rxjs'

// - Interface's Imports
import { accentName, accentOption, appearance, themeName, themeOption } from '@shared/interfaces/appearance/appearance'

// - Constant's Imports
import { ACCENT_SHADES, ACCENTS, DEFAULT_APPEARANCE, FONT_SIZES, THEMES } from '@shared/constants/global/appearance/appearance'
import { cookies } from '@shared/constants/cookies/cookies'

// - Service's Imports
import { ThemeService } from '@core/services/auth/theme/theme.service'
import { CookieService } from 'ngx-cookie-service'

/**
 * Design, accent colour, text size, motion and whether the theme follows the system.
 *
 * `ThemeService` keeps owning light and dark, which the navbar switch also
 * changes. This one only decides when the system is the one choosing, and
 * writes the rest straight on the document, where every screen reads it.
 */
@Injectable({
	providedIn: 'root'
})
export class AppearanceService {
	//+===================== SERVICES =====================+\\
	private readonly cookieService: CookieService = inject(CookieService)
	private readonly themeService: ThemeService = inject(ThemeService)

	private readonly systemDark: MediaQueryList = window.matchMedia('(prefers-color-scheme: dark)')

	//+===================== SUBJECTS =====================+\\
	private readonly appearance$: BehaviorSubject<appearance> = new BehaviorSubject<appearance>(this.read())

	constructor() {
		this.apply(this.appearance$.value)

		if (this.appearance$.value.followSystem) this.themeService.darkTheme = this.systemDark.matches

		this.systemDark.addEventListener('change', (event: MediaQueryListEvent) => {
			if (this.appearance$.value.followSystem) this.themeService.darkTheme = event.matches
		})

		// The navbar switch is an explicit choice: once it differs from the system, stop following it
		this.themeService.darkTheme.subscribe((isDark: boolean) => {
			if (this.appearance$.value.followSystem && isDark !== this.systemDark.matches) this.update({ followSystem: false })
		})
	}

	/**
	 * The current preferences.
	 *
	 * @public
	 * @returns {Observable<appearance>}
	 */
	public get appearance(): Observable<appearance> {
		return this.appearance$.asObservable()
	}

	/**
	 * The preferences right now, for whoever only needs them once.
	 *
	 * @public
	 * @returns {appearance}
	 */
	public get current(): appearance {
		return this.appearance$.value
	}

	/**
	 * What the design in use changes besides its colours.
	 *
	 * @public
	 * @returns {themeOption}
	 */
	public get theme(): themeOption {
		return THEMES.find(({ name }: themeOption) => name === this.current.theme) ?? THEMES[0]
	}

	/**
	 * Changes some preferences: applies them, remembers them and tells everyone.
	 *
	 * @public
	 * @param {Partial<appearance>} changes - Preferences to change.
	 * @returns {void}
	 */
	public update(changes: Partial<appearance>): void {
		const next: appearance = { ...this.appearance$.value, ...changes }

		this.cookieService.set(cookies.appearance, JSON.stringify(next), { path: '/', expires: 365 })
		this.apply(next)
		this.appearance$.next(next)
	}

	/**
	 * Chooses the theme: light, dark, or whatever the system uses.
	 *
	 * @public
	 * @param {'light' | 'dark' | 'system'} mode - Theme to use.
	 * @returns {void}
	 */
	public setMode(mode: 'light' | 'dark' | 'system'): void {
		this.update({ followSystem: mode === 'system' })
		this.themeService.darkTheme = mode === 'system' ? this.systemDark.matches : mode === 'dark'
	}

	/**
	 * Goes back to how the application looks out of the box.
	 *
	 * @public
	 * @returns {void}
	 */
	public reset(): void {
		this.update(DEFAULT_APPEARANCE)
		this.themeService.darkTheme = false
		this.themeService.toggleBar = false
	}

	/**
	 * Writes the preferences on the document.
	 *
	 * @private
	 * @param {appearance} value - Preferences to apply.
	 * @returns {void}
	 */
	private apply(value: appearance): void {
		const root: HTMLElement = document.documentElement
		const isOwn: boolean = value.accent === DEFAULT_APPEARANCE.accent
		const color: string | undefined = isOwn ? undefined : ACCENTS.find((option: accentOption) => option.name === value.accent)?.color

		root.dataset['theme'] = value.theme
		root.style.fontSize = `${value.fontSize}px`
		root.classList.toggle('reduce-motion', value.reduceMotion)
		root.classList.toggle('high-contrast', value.highContrast)
		root.style.setProperty('--accent-base', color ?? null)

		for (const { shade, mix, amount } of ACCENT_SHADES) {
			const property: string = `--color-primary-${shade}`

			// The palette of each theme was tuned by hand: removing the override brings it back untouched
			if (isOwn) root.style.removeProperty(property)
			else root.style.setProperty(property, `color-mix(in srgb, ${color}, ${mix} ${amount}%)`)
		}
		this.themeService.paintStatusBar()
	}

	/**
	 * Reads the saved preferences. A cookie can be edited or be left over from
	 * another version, so anything that is not valid falls back to the default.
	 *
	 * @private
	 * @returns {appearance}
	 */
	private read(): appearance {
		try {
			const saved: Partial<appearance> = JSON.parse(this.cookieService.get(cookies.appearance) || '{}')
			const accent: accentName | undefined = ACCENTS.find((option: accentOption) => option.name === saved.accent)?.name
			const theme: themeName | undefined = THEMES.find((option: themeOption) => option.name === saved.theme)?.name
			const fontSize: number = Number(saved.fontSize)

			return {
				followSystem: saved.followSystem === true,
				theme: theme ?? DEFAULT_APPEARANCE.theme,
				accent: accent ?? DEFAULT_APPEARANCE.accent,
				fontSize: FONT_SIZES.some(({ value }) => value === fontSize) ? fontSize : DEFAULT_APPEARANCE.fontSize,
				// Until the user decides, what the system asks for
				reduceMotion: saved.reduceMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches,
				highContrast: saved.highContrast ?? window.matchMedia('(prefers-contrast: more)').matches
			}
		} catch {
			return DEFAULT_APPEARANCE
		}
	}
}
