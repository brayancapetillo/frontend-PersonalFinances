// - Angular Imports
import { DOCUMENT } from '@angular/common'
import { inject, Injectable } from '@angular/core'
import { BehaviorSubject, Observable } from 'rxjs'

/**
 * How the application can be installed:
 * - `installed`: it is already open as an application.
 * - `ready`: the browser lets us ask.
 * - `manual`: Safari on iPhone and iPad only does it from its own menu.
 * - `unavailable`: the browser cannot, or it was already installed.
 */
export type installState = 'installed' | 'ready' | 'manual' | 'unavailable'

/** Event of Chromium with the question to install. TypeScript does not have it. */
interface installPromptEvent extends Event {
	prompt(): Promise<void>
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Installs the application in the device. */
@Injectable({
	providedIn: 'root'
})
export class InstallService {
	private readonly window: Window = inject(DOCUMENT).defaultView as Window

	/** The question of the browser, kept until the user wants it. */
	private question: installPromptEvent | null = null

	private readonly state$: BehaviorSubject<installState> = new BehaviorSubject<installState>(this.initialState())

	/** How it can be installed. */
	public get state(): Observable<installState> {
		return this.state$.asObservable()
	}

	/**
	 * Keeps the question of the browser, which comes soon after opening the
	 * page and only once.
	 *
	 * @public
	 * @returns {void}
	 */
	public listen(): void {
		this.window.addEventListener('beforeinstallprompt', (event: Event) => {
			// Without this, some browsers show their own bar over the page
			event.preventDefault()
			this.question = event as installPromptEvent
			this.state$.next('ready')
		})
		this.window.addEventListener('appinstalled', () => {
			this.question = null
			this.state$.next('installed')
		})
	}

	/**
	 * Asks the user to install it.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async install(): Promise<void> {
		if (this.question === null) return

		const question: installPromptEvent = this.question
		this.question = null
		await question.prompt()
		const { outcome } = await question.userChoice
		// The browser does not let the same question be used twice
		if (outcome === 'dismissed') this.state$.next('unavailable')
	}

	private initialState(): installState {
		const { navigator } = this.window
		const isOpenAsApp: boolean =
			this.window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
		if (isOpenAsApp) return 'installed'

		// The iPad says it is a Mac, but no Mac has a touch screen
		const isApple: boolean = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

		return isApple ? 'manual' : 'unavailable'
	}
}
