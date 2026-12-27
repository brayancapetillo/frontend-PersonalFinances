// - Angular Imports
import { inject, Injectable } from '@angular/core'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { cookies } from '@shared/constants/cookies/cookies'

// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'

// - Service's Imports
import { CookieService } from 'ngx-cookie-service'

// - Dependency's Imports
import { jwtDecode, JwtPayload } from 'jwt-decode'

/** What the application remembers of a session. None of it opens anything. */
interface sessionInfo extends signInSummary {
	/** ISO string */
	expiresAt: string
	/** Whether it outlives the browser, because the user asked for it */
	isRemembered: boolean
}

/** Cookies where older versions kept the tokens, within reach of any script, and the paths they used. */
const OLD_COOKIES: readonly string[] = ['token', 'refreshToken', 'rememberSession']
const OLD_PATHS: readonly string[] = ['/', APP_ROUTES.dashboard]

/**
 * The session, as this side knows it.
 *
 * The access token lives only in memory, and what renews it is in a cookie that
 * only the API reads: a script that slipped into a page finds nothing to take
 * away. What stays in a readable cookie is who the user is and until when, so a
 * page that just loaded knows whether there is a session to renew.
 */
@Injectable({
	providedIn: 'root'
})
export class TokenService {
	//+===================== SERVICES =====================+\\
	private readonly cookieService: CookieService = inject(CookieService)

	/** Gone when the page reloads; the session gets another one. */
	private token: string = ''

	constructor() {
		for (const path of OLD_PATHS) for (const name of OLD_COOKIES) this.cookieService.delete(name, path)
	}

	/**
	 * Token that signs the requests. It lasts a few minutes, and it is no longer
	 * used once the session ends, even if that was in another tab.
	 *
	 * @public
	 * @returns {string} Empty when there is none.
	 */
	public get accessToken(): string {
		return this.hasTokens ? this.token : ''
	}

	/**
	 * Whether the access token is still in force.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasAccess(): boolean {
		return this.isInForce(this.accessToken)
	}

	/**
	 * Whether there is a session: the access token is in force, or the session
	 * can still be renewed to get another one.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasSession(): boolean {
		return this.hasAccess || Date.parse(this.info?.expiresAt ?? '') > Date.now()
	}

	/**
	 * Whether there was a session, in force or not. It tells one that ended from
	 * a visitor who never had one.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasTokens(): boolean {
		return this.cookieService.check(cookies.sessionInfo)
	}

	/**
	 * Whose session it is.
	 *
	 * @public
	 * @returns {signInSummary | null} Null when there is none.
	 */
	public get user(): signInSummary | null {
		const info: sessionInfo | null = this.info

		return info !== null ? { id: info.id, name: info.name } : null
	}

	/**
	 * Keeps a session that was opened or renewed.
	 *
	 * One that is remembered is kept for as long as it can be renewed, and every
	 * renewal extends it. Without an expiry date the browser drops the cookie
	 * when it closes, the same as the one of the API.
	 *
	 * @public
	 * @param {sessionDTO} session - What the API answered.
	 * @param {boolean} isRemembered - Whether it outlives the browser. A renewal leaves it as it was.
	 * @returns {void}
	 */
	public save({ accessToken, expiresAt }: sessionDTO, isRemembered: boolean = this.info?.isRemembered ?? false): void {
		const { id, name }: signInSummary = jwtDecode<signInSummary>(accessToken)
		const info: sessionInfo = { id, name, expiresAt, isRemembered }

		this.token = accessToken
		this.cookieService.set(cookies.sessionInfo, JSON.stringify(info), {
			path: '/',
			sameSite: 'Lax',
			secure: location.protocol === 'https:',
			expires: isRemembered ? new Date(expiresAt) : undefined
		})
	}

	/**
	 * Forgets the session on this side.
	 *
	 * @public
	 * @returns {void}
	 */
	public clear(): void {
		this.token = ''
		this.cookieService.delete(cookies.sessionInfo, '/')
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * What is remembered of the session.
	 *
	 * @private
	 * @returns {sessionInfo | null} Null when there is nothing, or it cannot be read.
	 */
	private get info(): sessionInfo | null {
		try {
			return JSON.parse(this.cookieService.get(cookies.sessionInfo) || 'null')
		} catch {
			return null
		}
	}

	/**
	 * Whether a token can be read and has not expired. Only the server can tell
	 * whether it is authentic, and it does so on every request.
	 *
	 * @private
	 * @param {string} token - Token to check.
	 * @returns {boolean}
	 */
	private isInForce(token: string): boolean {
		try {
			const { exp }: JwtPayload = jwtDecode<JwtPayload>(token)

			return exp !== undefined && exp * 1000 > Date.now()
		} catch {
			return false
		}
	}
}
