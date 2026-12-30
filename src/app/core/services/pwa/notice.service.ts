// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { SwPush } from '@angular/service-worker'
import { BehaviorSubject, combineLatest, firstValueFrom, Observable, startWith, Subscription } from 'rxjs'

// - Environment's Imports
import { environment } from '../../../../environments/environment'

// - Constant's Imports
import { APP_REGION } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Service's Imports
import { ErrorHandlerService } from '../api/http/error/error-handler.service'

/**
 * Whether this browser gets the notices:
 * - `unsupported`: it cannot, or the application is not running from its server.
 * - `unavailable`: the server is not set up to send them.
 * - `denied`: the user blocked them, and only the browser can undo it.
 */
export type noticeState = 'loading' | 'unsupported' | 'unavailable' | 'denied' | 'off' | 'on'

/** Notices that arrive with the application closed. */
@Injectable({
	providedIn: 'root'
})
export class NoticeService {
	//+==================== SERVICES =====================+\\
	private readonly swPush: SwPush = inject(SwPush)
	private readonly http: HttpClient = inject(HttpClient)
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)

	private readonly generalUrlPush: string = `${environment.urlApiPersonalFinances}push`

	private readonly state$: BehaviorSubject<noticeState> = new BehaviorSubject<noticeState>('loading')

	/** Key of the server, needed to accept the notices. */
	private key: string | null = null
	private current: PushSubscription | null = null

	/** While the user turns them on, which tells the server by itself. */
	private isEnabling: boolean = false
	private watching: Subscription = Subscription.EMPTY

	/** Whether this browser gets the notices. */
	public get state(): Observable<noticeState> {
		return this.state$.asObservable()
	}

	/**
	 * Finds out how this browser is, and tells the server who uses it now and in
	 * which language, which may have changed since the last time.
	 *
	 * @public
	 * @returns {void}
	 */
	public start(): void {
		if (!this.swPush.isEnabled) {
			this.state$.next('unsupported')
			return
		}

		this.watching.unsubscribe()
		this.watching = combineLatest([
			this.swPush.subscription,
			this.http.get<successResponse<string | null>>(`${this.generalUrlPush}/key`).pipe(startWith(null))
		]).subscribe({
			next: ([subscription, response]) => {
				if (response === null) return

				this.key = response.data
				const known: string | undefined = this.current?.endpoint
				this.current = subscription
				this.refresh()
				if (this.key !== null && !this.isEnabling && subscription !== null && subscription.endpoint !== known)
					this.send(subscription).catch(() => undefined)
			},
			// It is not worth an error on every page: the settings say they are not available
			error: () => this.state$.next('unavailable')
		})
	}

	/**
	 * Asks the user for permission and starts to receive the notices.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async enable(): Promise<void> {
		if (this.key === null) return

		this.isEnabling = true
		try {
			const subscription: PushSubscription = await this.swPush.requestSubscription({ serverPublicKey: this.key })
			this.current = subscription
			await this.send(subscription)
		} catch (error: unknown) {
			// Saying no to the browser is not an error
			if (Notification.permission === 'granted') this.errorHandleService.errorHandleHttp('error', error, 'notices')
		} finally {
			this.isEnabling = false
		}
		this.refresh()
	}

	/**
	 * Stops receiving the notices in this browser. It also happens when the
	 * session ends: they talk about the money of whoever leaves.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async disable(): Promise<void> {
		const subscription: PushSubscription | null = this.current
		if (subscription === null) return

		this.current = null
		this.state$.next('off')
		// Each one is enough by itself, so a failure in one does not stop the other
		await Promise.allSettled([
			firstValueFrom(this.http.post(`${this.generalUrlPush}/unsubscription`, { endpoint: subscription.endpoint })),
			this.swPush.unsubscribe()
		])
	}

	/**
	 * Sends a notice to the browsers of the user, to see that they arrive.
	 *
	 * @public
	 * @returns {Promise<number | null>} How many browsers it went to; null when it failed, already reported.
	 */
	public async test(): Promise<number | null> {
		try {
			return (await firstValueFrom(this.http.post<successResponse<number>>(`${this.generalUrlPush}/test`, null))).data
		} catch (error: unknown) {
			this.errorHandleService.errorHandleHttp('error', error, 'notices')

			return null
		}
	}

	private refresh(): void {
		if (this.key === null) this.state$.next('unavailable')
		else if (Notification.permission === 'denied') this.state$.next('denied')
		else this.state$.next(this.current === null ? 'off' : 'on')
	}

	private async send(subscription: PushSubscription): Promise<void> {
		const { endpoint, keys } = subscription.toJSON()
		await firstValueFrom(this.http.post(`${this.generalUrlPush}/subscription`, { endpoint, keys, ...APP_REGION }))
	}
}
