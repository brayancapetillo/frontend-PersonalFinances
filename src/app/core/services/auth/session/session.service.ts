// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { Router, UrlTree } from '@angular/router'
import { catchError, finalize, map, Observable, shareReplay, tap, throwError } from 'rxjs'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'

// - Service's Imports
import { AuthService } from '@core/services/api/auth/auth.service'
import { ProfileService } from '@core/services/api/user/profile.service'
import { NoticeService } from '@core/services/pwa/notice.service'
import { SyncService } from '@core/services/offline/sync.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { TokenService } from '@core/services/auth/token/token.service'
import { NOBODY, UserService } from '@core/services/auth/user/user.service'

/** Answers that mean the session is no longer good, and not that the server failed. */
const REJECTED: readonly number[] = [clientErrorStatusCodes.BAD_REQUEST, clientErrorStatusCodes.UNAUTHORIZED, clientErrorStatusCodes.FORBIDDEN]

/** Time to stop the notices before closing the session, in milliseconds */
const NOTICES_TIMEOUT: number = 1500

/**
 * Renews and ends the session. Everything that ends it goes through here, so
 * the application is always left in the same state.
 */
@Injectable({
	providedIn: 'root'
})
export class SessionService {
	//+===================== SERVICES =====================+\\
	private readonly authService: AuthService = inject(AuthService)
	private readonly tokenService: TokenService = inject(TokenService)
	private readonly profileService: ProfileService = inject(ProfileService)
	private readonly userService: UserService = inject(UserService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly noticeService: NoticeService = inject(NoticeService)
	private readonly sync: SyncService = inject(SyncService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)
	private readonly router: Router = inject(Router)

	/** The renewal in progress, shared by everyone who needs it at the same time. */
	private renewal: Observable<string> | null = null

	/** Whether the user is already being taken out. */
	private isEnding: boolean = false

	/**
	 * Gets new tokens. A page asks for many things at once and all of them fail
	 * together when the token expires, so they share a single renewal.
	 *
	 * @public
	 * @returns {Observable<string>} The new access token.
	 */
	public renew(): Observable<string> {
		this.renewal ??= this.authService.refreshToken().pipe(
			tap((response: successResponse<sessionDTO>) => this.userService.setUserByToken(response.data)),
			map((response: successResponse<sessionDTO>) => response.data.accessToken),
			finalize(() => (this.renewal = null)),
			shareReplay(1)
		)

		return this.renewal
	}

	/**
	 * Renews the session or, when the server no longer accepts it, ends it.
	 *
	 * A server that is down or a lost connection does not end it: the session
	 * is still good and the next request can try again.
	 *
	 * @public
	 * @returns {Observable<string>} The new access token.
	 */
	public renewOrExpire(): Observable<string> {
		return this.renew().pipe(
			catchError((error: unknown) => {
				if (this.isRejection(error)) this.expire()

				return throwError(() => error)
			})
		)
	}

	/**
	 * Whether a renewal failed because the session is over.
	 *
	 * @public
	 * @param {unknown} error - What the renewal failed with.
	 * @returns {boolean}
	 */
	public isRejection(error: unknown): boolean {
		return error instanceof HttpErrorResponse && REJECTED.includes(error.status)
	}

	/**
	 * Ends the session because the user asks for it, and goes to the sign in
	 * screen. Theme and sidebar preferences belong to the browser, so they
	 * stay.
	 *
	 * It asks first when there are unsaved changes: once the session is gone
	 * there is no going back. Only the API can delete the cookie that renews it,
	 * but a server that is down does not keep the user in.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async signOut(): Promise<void> {
		if (!(await this.unsavedChanges.canLeave())) return

		// Coming back in needs the server, and what has not been sent would wait until then
		if (this.sync.hasPending) {
			this.toastMessage.add('warn', $localize`Tienes cambios por sincronizar`, $localize`Podrás cerrar sesión cuando lleguen a tu servidor.`)
			return
		}

		// It needs the session, so it goes before closing it; it never keeps the user waiting for long
		await Promise.race([this.noticeService.disable(), new Promise((resolve) => setTimeout(resolve, NOTICES_TIMEOUT))])
		this.authService.signOut().subscribe({ error: () => undefined })
		this.clear()
		this.router.navigate([APP_ROUTES.login])
	}

	/**
	 * Ends a session that ran out while it was in use, and says so. Several
	 * requests can find out at the same time: only the first one counts.
	 *
	 * @public
	 * @returns {void}
	 */
	public expire(): void {
		if (this.isEnding || this.router.url.startsWith(APP_ROUTES.auth)) return

		this.isEnding = true
		this.router.navigateByUrl(this.end(this.router.url)).finally(() => (this.isEnding = false))
	}

	/**
	 * Forgets everything about the session, and says where to go from there.
	 *
	 * @public
	 * @param {string} returnUrl - Page to come back to after signing in again.
	 * @returns {UrlTree}
	 */
	public end(returnUrl: string): UrlTree {
		// Without tokens there was no session to end: nobody has signed in, or they signed out in another tab
		const page: string = this.tokenService.hasTokens ? APP_ROUTES.sessionExpired : APP_ROUTES.login

		this.unsavedChanges.discard()
		this.clear()

		// The home page opens by default, so there is no need to write it in the address
		const isHome: boolean = [APP_ROUTES.dashboard, APP_ROUTES.home].some((home: string) => home === returnUrl)

		return this.router.createUrlTree([page], { queryParams: isHome ? {} : { returnUrl } })
	}

	/**
	 * Forgets the session and everything known about the user, without going
	 * anywhere.
	 *
	 * @public
	 * @returns {void}
	 */
	public clear(): void {
		this.tokenService.clear()
		this.userService.setUser = NOBODY
		this.profileService.clear()
		this.sync.forget()
	}
}
