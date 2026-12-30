// - Angular Imports
import { inject, Injectable, NgZone } from '@angular/core'
import { BehaviorSubject, distinctUntilChanged, filter, map, Observable } from 'rxjs'

// - Environment's Imports
import { environment } from '../../../../environments/environment'

/** Time the server has to say it is there, in milliseconds. A computer that is off does not answer at all. */
const CHECK_TIMEOUT: number = 4000

/** How often it looks for a server that was not there. */
const RETRY_INTERVAL: number = 20000

/** Where it writes down that the server was off, for the next time the application opens. */
const OFFLINE_KEY: string = 'serverWasOff'

/** Time in the background after which what was known no longer counts. */
const STALE_AFTER: number = 15000

/**
 * Whether the server can be reached. Having internet is not enough: the
 * computer where it lives can be off.
 *
 * It asks when the application opens or comes back to the front, and while
 * there is no answer. The rest of the time, a request that gets no answer is
 * who finds out.
 *
 * If the server was off the last time, it is taken for off from the start: the
 * copy of the device opens at once, and the answer comes later.
 */
@Injectable({
	providedIn: 'root'
})
export class ConnectionService {
	private readonly zone: NgZone = inject(NgZone)

	/** Null while it is not known. */
	private readonly state$: BehaviorSubject<boolean | null> = new BehaviorSubject<boolean | null>(this.wasOff ? false : null)

	private checking: Promise<boolean> | null = null
	private retry: ReturnType<typeof setTimeout> | undefined
	private hiddenAt: number = 0

	constructor() {
		if (this.state$.value === false) void this.check()

		window.addEventListener('online', () => void this.check())
		window.addEventListener('offline', () => this.lost())
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'hidden') {
				this.hiddenAt = Date.now()
				return
			}

			if (this.isOnline && Date.now() - this.hiddenAt < STALE_AFTER) return

			// What was known no longer counts, unless it was off: then the copy goes on meanwhile
			if (this.isOnline) this.state$.next(null)
			void this.check()
		})
	}

	/** Every time the server comes or goes. */
	public get changes(): Observable<boolean> {
		return this.state$.pipe(
			filter((state: boolean | null) => state !== null),
			map(Boolean),
			distinctUntilChanged()
		)
	}

	/** Whether it answered the last time. */
	public get isOnline(): boolean {
		return this.state$.value === true
	}

	/**
	 * Whether the server can be reached, asking it only when it is not known.
	 *
	 * @public
	 * @returns {Promise<boolean>}
	 */
	public async ready(): Promise<boolean> {
		return this.state$.value ?? this.check()
	}

	/**
	 * Tells that a request got no answer.
	 *
	 * @public
	 * @returns {void}
	 */
	public lost(): void {
		this.set(false)
	}

	/**
	 * Asks the server whether it is there. Everyone who asks at once shares the
	 * answer.
	 *
	 * @public
	 * @returns {Promise<boolean>}
	 */
	public check(): Promise<boolean> {
		this.checking ??= this.ask().then((isOnline: boolean) => {
			this.checking = null
			this.set(isOnline)

			return isOnline
		})

		return this.checking
	}

	//&===================== PRIVATE =====================&\\
	/**
	 * Keeps what is known and, while there is no server, asks again later.
	 *
	 * @private
	 * @param {boolean} isOnline - Whether it answered.
	 * @returns {void}
	 */
	private set(isOnline: boolean): void {
		clearTimeout(this.retry)
		// A timer that never ends would keep Angular from settling
		if (!isOnline) this.zone.runOutsideAngular(() => (this.retry = setTimeout(() => this.zone.run(() => void this.check()), RETRY_INTERVAL)))

		if (this.state$.value === isOnline) return

		this.state$.next(isOnline)
		this.wasOff = !isOnline
	}

	/** Whether the server was off the last time. */
	private get wasOff(): boolean {
		try {
			return localStorage.getItem(OFFLINE_KEY) !== null
		} catch {
			return false
		}
	}

	private set wasOff(isOff: boolean) {
		try {
			if (isOff) localStorage.setItem(OFFLINE_KEY, '1')
			else localStorage.removeItem(OFFLINE_KEY)
		} catch {
			// Without storage it asks the next time
		}
	}

	/**
	 * @private
	 * @returns {Promise<boolean>}
	 */
	private async ask(): Promise<boolean> {
		if (!navigator.onLine) return false

		const abort: AbortController = new AbortController()
		const timeout = setTimeout(() => abort.abort(), CHECK_TIMEOUT)

		try {
			const response: Response = await fetch(`${environment.urlApiPersonalFinances}health`, { cache: 'no-store', signal: abort.signal })

			// The page of a hotel or an airport also answers, but not with this
			return response.ok && ((await response.json()) as { success?: boolean }).success === true
		} catch {
			return false
		} finally {
			clearTimeout(timeout)
		}
	}
}
