// - Angular Imports
import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http'
import { inject, Injector } from '@angular/core'
import { catchError, Observable, switchMap, throwError } from 'rxjs'

// - Constant's Imports
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// - Service's Imports
import { SessionService } from '@core/services/auth/session/session.service'
import { TokenService } from '@core/services/auth/token/token.service'

/** Everything that is done without a session: it carries the cookie of the session instead of a token, and a 401 from there is an answer and not an expired token. */
const AUTH_ENDPOINTS: RegExp = /\/auth\/\w+$/

/**
 * A copy of a request signed with a token.
 *
 * @param {HttpRequest<unknown>} request - Request to sign.
 * @param {string} token - Access token.
 * @returns {HttpRequest<unknown>}
 */
const sign = (request: HttpRequest<unknown>, token: string): HttpRequest<unknown> =>
	request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })

/**
 * Signs every request and, when the server says the token has expired, renews
 * it and sends the request again. The page never finds out.
 *
 * It tries only once: if the second attempt is refused too, that is the answer.
 *
 * @param {HttpRequest<unknown>} request - Request about to be sent.
 * @param {HttpHandlerFn} next - Sends it.
 * @returns {Observable<HttpEvent<unknown>>}
 */
export const httpInterceptor: HttpInterceptorFn = (request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
	if (AUTH_ENDPOINTS.test(request.url)) return next(request.clone({ withCredentials: true }))

	const tokenService: TokenService = inject(TokenService)
	const injector: Injector = inject(Injector)
	const token: string = tokenService.accessToken

	return next(sign(request, token)).pipe(
		catchError((error: unknown) => {
			if (!(error instanceof HttpErrorResponse) || error.status !== clientErrorStatusCodes.UNAUTHORIZED) return throwError(() => error)

			// Another request, or another tab, may have renewed it while this one was on its way
			const current: string = tokenService.accessToken
			if (current !== token && tokenService.hasAccess) return next(sign(request, current))

			// Asked for here and not above: the session makes requests of its own
			return injector
				.get(SessionService)
				.renewOrExpire()
				.pipe(switchMap((renewed: string) => next(sign(request, renewed))))
		})
	)
}
