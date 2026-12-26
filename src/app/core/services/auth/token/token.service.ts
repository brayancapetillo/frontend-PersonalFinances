// - Angular Imports
import { inject, Injectable } from '@angular/core'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { cookies } from '@shared/constants/cookies/cookies'

// - Interface's Imports
import { tokenSummary } from '@shared/interfaces/dtos/auth/tokenSumary.dto'

// - Service's Imports
import { CookieOptions, CookieService } from 'ngx-cookie-service'

// - Dependency's Imports
import { jwtDecode, JwtPayload } from 'jwt-decode'

/**
 * Path a token could have been stored under by an older version, which wrote
 * them without one. A cookie can only be deleted from the path it was written
 * on, and while it is there it hides the one at the root.
 */
const OLD_PATH: string = APP_ROUTES.dashboard

/**
 * The tokens of the session, as the browser keeps them. Nobody else reads or
 * writes their cookies.
 */
@Injectable({
	providedIn: 'root'
})
export class TokenService {
	//+===================== SERVICES =====================+\\
	private readonly cookieService: CookieService = inject(CookieService)

	/**
	 * Token that signs the requests. It lasts a few minutes.
	 *
	 * @public
	 * @returns {string} Empty when there is none.
	 */
	public get accessToken(): string {
		return this.cookieService.get(cookies.token)
	}

	/**
	 * Token that gets a new access token. It lasts a few days.
	 *
	 * @public
	 * @returns {string} Empty when there is none.
	 */
	public get refreshToken(): string {
		return this.cookieService.get(cookies.refreshToken)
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
	 * Whether there is a session: the access token is in force, or there is a
	 * refresh token in force to get another one.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasSession(): boolean {
		return this.hasAccess || this.isInForce(this.refreshToken)
	}

	/**
	 * Whether there is any token, in force or not. It tells a session that ended
	 * from a visitor who never had one.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasTokens(): boolean {
		return this.accessToken !== '' || this.refreshToken !== ''
	}

	/**
	 * Whether the session outlives the browser, because the user asked for it.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isRemembered(): boolean {
		return this.cookieService.check(cookies.rememberSession)
	}

	/**
	 * Stores the tokens of a session.
	 *
	 * A session that is remembered is kept for as long as its refresh token is
	 * good, and every renewal extends it. Without an expiry date the browser
	 * drops the cookies when it closes.
	 *
	 * @public
	 * @param {tokenSummary} tokens - Tokens to store.
	 * @param {boolean} isRemembered - Whether it outlives the browser. A renewal leaves it as it was.
	 * @returns {void}
	 */
	public save(tokens: tokenSummary, isRemembered: boolean = this.isRemembered): void {
		this.delete(OLD_PATH)

		// On a server with HTTPS they never travel without it
		const secure: boolean = location.protocol === 'https:'

		const options: CookieOptions = {
			path: '/',
			sameSite: 'Lax',
			secure,
			expires: isRemembered ? this.expiryOf(tokens.refreshToken) : undefined
		}

		this.cookieService.set(cookies.token, tokens.accessToken, options)
		this.cookieService.set(cookies.refreshToken, tokens.refreshToken, options)

		if (isRemembered) this.cookieService.set(cookies.rememberSession, '1', options)
		else this.cookieService.delete(cookies.rememberSession, '/')
	}

	/**
	 * Drops the tokens.
	 *
	 * @public
	 * @returns {void}
	 */
	public clear(): void {
		this.delete(OLD_PATH)
		this.delete('/')
		this.cookieService.delete(cookies.rememberSession, '/')
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Whether a token can be read and has not expired. Only the server can tell
	 * whether it is authentic, and it does so on every request.
	 *
	 * @private
	 * @param {string} token - Token to check.
	 * @returns {boolean}
	 */
	private isInForce(token: string): boolean {
		const expiry: Date | undefined = this.expiryOf(token)

		return expiry !== undefined && expiry.getTime() > Date.now()
	}

	/**
	 * When a token expires.
	 *
	 * @private
	 * @param {string} token - Token to read.
	 * @returns {Date | undefined} Undefined when it cannot be read or does not say.
	 */
	private expiryOf(token: string): Date | undefined {
		try {
			const { exp }: JwtPayload = jwtDecode<JwtPayload>(token)

			return exp !== undefined ? new Date(exp * 1000) : undefined
		} catch {
			return undefined
		}
	}

	/**
	 * Deletes the cookies of the tokens from a path.
	 *
	 * @private
	 * @param {string} path - Path they were written on.
	 * @returns {void}
	 */
	private delete(path: string): void {
		this.cookieService.delete(cookies.token, path)
		this.cookieService.delete(cookies.refreshToken, path)
	}
}
